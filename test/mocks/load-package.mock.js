const cache = new Map();

const loadPackage = (packageName, context, loaderFn) => {
  return loaderFn ? loaderFn() : require(packageName);
};

const loadPackageCached = (packageName, context, loaderFn) => {
  if (cache.has(packageName)) {
    return cache.get(packageName);
  }
  const pkg = loadPackage(packageName, context, loaderFn);
  cache.set(packageName, pkg);
  return pkg;
};

const tryLoadPackage = (packageName, context, loaderFn) => {
  try {
    return loadPackage(packageName, context, loaderFn);
  } catch {
    return undefined;
  }
};

module.exports = {
  loadPackage,
  loadPackageCached,
  tryLoadPackage,
};