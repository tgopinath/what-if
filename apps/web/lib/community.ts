"use client";
import { afterReport, isPostId, normalizePost, postId, type PostStatus, type ReportReason, type SharedPost } from "@whatif/engine";

/**
 * Community sharing backend: Cloud Firestore in the shared Firebase project (collections wi_*), with
 * anonymous sign-in. No server of our own, so it also works in the offline Android build when online.
 * Rules live in firebase/what-if.rules and are enforced by Firestore; until they're published every call
 * fails with "permission-denied" and the UI says sharing isn't switched on yet.
 *
 *   wi_posts/{id}      a public post (question + model inputs/scenario/seed, optional note and name)
 *   wi_reports/{id_uid} one report per person per post; reaching AUTO_HIDE_REPORTS hides the post
 *   wi_mods/{uid}      moderators (added by hand in the Firebase console)
 */

const FB_CONFIG = {
  apiKey: "AIzaSyAAfa2HyBS5G2Jduael4xCK-Dx2QNncWms",
  authDomain: "gopinath-apps.firebaseapp.com",
  projectId: "gopinath-apps",
  storageBucket: "gopinath-apps.firebasestorage.app",
  messagingSenderId: "649205795156",
  appId: "1:649205795156:web:4c862128a89af5e98ae0c1",
};

export type Post = SharedPost & { id: string; author: string; createdAt: number; status: PostStatus; reports: number };

type Client = {
  uid: string;
  db: import("firebase/firestore").Firestore;
  fs: typeof import("firebase/firestore");
};

let clientP: Promise<Client> | null = null;
function client(): Promise<Client> {
  return (clientP ??= (async () => {
    const [{ initializeApp, getApps }, authM, fs] = await Promise.all([import("firebase/app"), import("firebase/auth"), import("firebase/firestore")]);
    const app = getApps().find((a) => a.name === "whatif") ?? initializeApp(FB_CONFIG, "whatif");
    const auth = authM.getAuth(app);
    await auth.authStateReady();
    if (!auth.currentUser) await authM.signInAnonymously(auth);
    return { uid: auth.currentUser!.uid, db: fs.getFirestore(app), fs };
  })().catch((e) => {
    clientP = null;
    throw e;
  }));
}

export class CommunityError extends Error {
  constructor(message: string, public code: "off" | "offline" | "denied" | "invalid" | "unknown") {
    super(message);
  }
}

/** Firebase errors → plain messages. permission-denied on a public read means the rules aren't live yet. */
export function explain(err: unknown, action: "read" | "write" = "read"): CommunityError {
  if (err instanceof CommunityError) return err;
  const code = (err as { code?: string })?.code ?? "";
  if (code.includes("permission-denied")) {
    return action === "read"
      ? new CommunityError("Community sharing isn't switched on yet.", "off")
      : new CommunityError("That wasn't allowed. Community sharing may not be switched on yet.", "denied");
  }
  if (code.includes("unavailable") || code.includes("network") || (typeof navigator !== "undefined" && !navigator.onLine)) return new CommunityError("You're offline. Try again when you're connected.", "offline");
  console.warn("[community]", err);
  return new CommunityError("Something went wrong. Try again in a moment.", "unknown");
}

function toPost(id: string, d: Record<string, unknown>): Post {
  const p = normalizePost(d as unknown as SharedPost);
  const at = d.createdAt as { toMillis?: () => number } | undefined;
  return { ...p, id, author: String(d.author ?? ""), createdAt: at?.toMillis ? at.toMillis() : Date.now(), status: (d.status as PostStatus) ?? "live", reports: Number(d.reports) || 0 };
}

const POSTS = "wi_posts";

/** Publishes a post; returns its id. The caller has already run checkPost(). */
export async function publish(post: SharedPost): Promise<string> {
  try {
    const c = await client();
    const id = postId();
    const p = normalizePost(post);
    await c.fs.setDoc(c.fs.doc(c.db, POSTS, id), { ...p, author: c.uid, createdAt: c.fs.serverTimestamp(), status: "live", reports: 0 });
    return id;
  } catch (e) {
    throw explain(e, "write");
  }
}

/** Latest live posts, newest first (ids sort by time, so no index is needed). */
export async function latest(max = 40): Promise<Post[]> {
  try {
    const c = await client();
    const q = c.fs.query(c.fs.collection(c.db, POSTS), c.fs.where("status", "==", "live"), c.fs.limit(max));
    const snap = await c.fs.getDocs(q);
    return snap.docs.map((d) => toPost(d.id, d.data())).sort((a, b) => (a.id < b.id ? -1 : 1));
  } catch (e) {
    throw explain(e);
  }
}

export async function getPost(id: string): Promise<Post | null> {
  if (!isPostId(id)) return null;
  try {
    const c = await client();
    const d = await c.fs.getDoc(c.fs.doc(c.db, POSTS, id));
    return d.exists() ? toPost(d.id, d.data()) : null;
  } catch (e) {
    const err = explain(e);
    if (err.code === "off") return null; // hidden / removed posts aren't readable, same as missing
    throw err;
  }
}

/** One report per person per post. The post's counter moves in the same batch, and hides it at the threshold. */
export async function report(id: string, reason: ReportReason, note = ""): Promise<"reported" | "already"> {
  try {
    const c = await client();
    const rRef = c.fs.doc(c.db, "wi_reports", `${id}_${c.uid}`);
    const pRef = c.fs.doc(c.db, POSTS, id);
    return await c.fs.runTransaction(c.db, async (tx) => {
      const post = await tx.get(pRef);
      if (!post.exists()) throw new CommunityError("This post is no longer available.", "invalid");
      const mine = await tx.get(rRef);
      if (mine.exists()) return "already" as const;
      const next = afterReport({ reports: Number(post.data().reports) || 0, status: post.data().status as PostStatus });
      tx.set(rRef, { postId: id, uid: c.uid, reason, note: note.trim().slice(0, 200), at: c.fs.serverTimestamp() });
      tx.update(pRef, next);
      return "reported" as const;
    });
  } catch (e) {
    throw explain(e, "write");
  }
}

export async function deleteOwn(id: string) {
  try {
    const c = await client();
    await c.fs.deleteDoc(c.fs.doc(c.db, POSTS, id));
  } catch (e) {
    throw explain(e, "write");
  }
}

export async function myUid() {
  return (await client()).uid;
}

// ------------------------------------------------------------------ moderation

export async function isModerator(): Promise<boolean> {
  try {
    const c = await client();
    return (await c.fs.getDoc(c.fs.doc(c.db, "wi_mods", c.uid))).exists();
  } catch {
    return false;
  }
}

export type Report = { id: string; postId: string; reason: ReportReason; note: string; at: number };

/** Posts waiting for a moderator (hidden by reports) and the reports behind them. */
export async function queue(): Promise<{ hidden: Post[]; reports: Report[] }> {
  try {
    const c = await client();
    const [hidden, reports] = await Promise.all([
      c.fs.getDocs(c.fs.query(c.fs.collection(c.db, POSTS), c.fs.where("status", "==", "hidden"), c.fs.limit(100))),
      c.fs.getDocs(c.fs.query(c.fs.collection(c.db, "wi_reports"), c.fs.limit(300))),
    ]);
    return {
      hidden: hidden.docs.map((d) => toPost(d.id, d.data())),
      reports: reports.docs.map((d) => {
        const x = d.data();
        const at = x.at as { toMillis?: () => number } | undefined;
        return { id: d.id, postId: String(x.postId), reason: x.reason as ReportReason, note: String(x.note ?? ""), at: at?.toMillis ? at.toMillis() : 0 };
      }),
    };
  } catch (e) {
    throw explain(e);
  }
}

/** Moderator decision: put back (clears the report count) or remove. */
export async function moderate(id: string, status: "live" | "removed") {
  try {
    const c = await client();
    await c.fs.updateDoc(c.fs.doc(c.db, POSTS, id), status === "live" ? { status, reports: 0 } : { status });
  } catch (e) {
    throw explain(e, "write");
  }
}

export async function dismissReport(reportId: string) {
  try {
    const c = await client();
    await c.fs.deleteDoc(c.fs.doc(c.db, "wi_reports", reportId));
  } catch (e) {
    throw explain(e, "write");
  }
}
