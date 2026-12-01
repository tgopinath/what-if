/**
 * STATIC_EXPORT=1 builds a fully offline copy of the app (out/) for the Android APK.
 * The engine runs on the device; scripts/build-android.sh sets the optional server-only
 * AI route aside during the build, and the Lab then shows AI exploration as off.
 */
const staticExport = process.env.STATIC_EXPORT === "1";

/** @type {import("next").NextConfig} */
export default {
  transpilePackages: ["@whatif/engine"],
  ...(staticExport && {
    output: "export",
    trailingSlash: true,
    images: { unoptimized: true },
  }),
};
