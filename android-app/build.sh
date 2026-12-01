#!/bin/zsh
# Builds the offline WHAT IF? Android app: static web export → Capacitor → debug APK.
# The whole app (engine included) runs on the phone; no server or internet needed.
set -e
D=${0:A:h}
cd $D/../apps/web && sh scripts/build-android.sh
cd $D
[ -d android ] || npx cap add android
npx cap sync android
sed -i '' 's#gradle-8.14.3-all.zip#gradle-9.4.1-bin.zip#' android/gradle/wrapper/gradle-wrapper.properties
R=android/app/src/main/res
for p in mdpi:48 hdpi:72 xhdpi:96 xxhdpi:144 xxxhdpi:192; do n=${p%%:*}; px=${p##*:}
  for f in ic_launcher ic_launcher_round; do sips -z $px $px ../assets/icon.png --out $R/mipmap-$n/$f.png >/dev/null; done
done
rm -rf $R/mipmap-anydpi-v26
export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home" ANDROID_HOME="$HOME/Library/Android/sdk"
(cd android && ./gradlew --no-daemon --init-script ~/Documents/android-wrappers/maven-mirror.gradle assembleDebug)
cp android/app/build/outputs/apk/debug/app-debug.apk $D/what-if.apk
echo "BUILT $D/what-if.apk"
