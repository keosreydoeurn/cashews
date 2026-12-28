export function asyncRouter(router) {
  for (const method of ["use", "get", "post", "put", "patch", "delete", "options", "head", "all"]) {
    const original = router[method].bind(router);
    router[method] = (...args) => {
      const wrapped = args.map((argument) => {
        if (Array.isArray(argument)) return argument.map(wrapHandler);
        return typeof argument === "function" ? wrapHandler(argument) : argument;
      });
      return original(...wrapped);
    };
  }
  return router;
}

function wrapHandler(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}
