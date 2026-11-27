// validate({ body, query, params }) checks the request against zod schemas.
// Parsed (trimmed, coerced, defaulted) values are put on req.valid.body,
// req.valid.query and req.valid.params. Controllers read from req.valid,
// never from req.body/req.query directly. Invalid input becomes a 400.
export const validate = (schemas) => (req, _res, next) => {
  req.valid = {};
  for (const part of ['params', 'query', 'body']) {
    if (schemas[part]) {
      // Express 5's req.query is read-only, hence req.valid.
      req.valid[part] = schemas[part].parse(req[part] ?? {});
    }
  }
  next();
};
