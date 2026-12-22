// One place that turns errors into JSON responses, so controllers can just throw.
// Express 5 passes errors from async handlers here automatically.

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function notFound(req, res) {
  res.status(404).json({ message: "Not found" });
}

// Express recognises error handlers by their four arguments.
// eslint-disable-next-line no-unused-vars
function handleErrors(error, req, res, next) {
  if (error instanceof HttpError) {
    return res.status(error.status).json({ message: error.message });
  }

  // Bad ids and failed model checks are the caller's mistake, not ours.
  if (error.name === "CastError") {
    return res.status(404).json({ message: "Not found" });
  }
  if (error.name === "ValidationError") {
    const first = Object.values(error.errors)[0];
    return res.status(400).json({ message: first.message });
  }
  if (error.type === "entity.parse.failed" || error.type === "entity.too.large") {
    return res.status(error.status).json({ message: "Could not read that request" });
  }

  console.error(`${req.method} ${req.path}:`, error.message);
  res.status(500).json({ message: "Something went wrong on our side. Try again." });
}

module.exports = { HttpError, notFound, handleErrors };
