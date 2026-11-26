// Extends app.json for builds.
//
// ALLOW_HTTP_BACKEND=1 (set by the "preview" profile in eas.json) lets a TEST
// build talk to a backend over plain http://, such as the development backend on
// your computer (http://10.x.x.x:3000). Android blocks plain HTTP in release
// builds by default, which is the right thing for real apps, so the production
// profile leaves it off and must use an https:// backend.
module.exports = ({ config }) => {
  const plugins = [...(config.plugins ?? [])];
  if (process.env.ALLOW_HTTP_BACKEND === '1') {
    plugins.push(['expo-build-properties', { android: { usesCleartextTraffic: true } }]);
  }
  return { ...config, plugins };
};
