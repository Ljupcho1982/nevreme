// Signs release builds (APK and AAB) with the Google Play upload key when the
// NEVREME_UPLOAD_* environment variables are set (the GitHub workflow sets them
// from repository secrets). Without them, release builds keep Expo's debug key.
// No key or password is ever stored in the repository.
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// nevreme-upload-signing';

const UPLOAD_CONFIG = `
        ${MARKER}
        upload {
            def uploadStore = System.getenv('NEVREME_UPLOAD_STORE_FILE')
            if (uploadStore) {
                storeFile file(uploadStore)
                storePassword System.getenv('NEVREME_UPLOAD_STORE_PASSWORD')
                keyAlias System.getenv('NEVREME_UPLOAD_KEY_ALIAS')
                keyPassword System.getenv('NEVREME_UPLOAD_KEY_PASSWORD')
            }
        }`;

module.exports = function withUploadSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (src.includes(MARKER)) return cfg;

    const debugBlock = /signingConfigs\s*\{\s*debug\s*\{[^}]*\}/;
    if (!debugBlock.test(src)) {
      throw new Error('with-upload-signing: signingConfigs.debug block not found in app/build.gradle');
    }
    src = src.replace(debugBlock, (match) => `${match}${UPLOAD_CONFIG}`);

    const releaseSigning = /(release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/;
    if (!releaseSigning.test(src)) {
      throw new Error('with-upload-signing: release signingConfig not found in app/build.gradle');
    }
    src = src.replace(
      releaseSigning,
      "$1signingConfig System.getenv('NEVREME_UPLOAD_STORE_FILE') ? signingConfigs.upload : signingConfigs.debug",
    );

    cfg.modResults.contents = src;
    return cfg;
  });
};
