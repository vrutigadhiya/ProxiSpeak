function errorMiddleware(error, req, res, next) {
  console.error(error);

  if (error.code === 11000) {
    return res.status(409).json({ message: "A record with that unique value already exists" });
  }
  if (error.name === "ValidationError") {
    return res.status(400).json({
      message: "Validation failed",
      errors: Object.values(error.errors).map(item => item.message)
    });
  }

  const statusCode = error.statusCode || 500;
  return res.status(statusCode).json({
    message: statusCode === 500 ? "Internal server error" : error.message
  });
}
module.exports = errorMiddleware;
