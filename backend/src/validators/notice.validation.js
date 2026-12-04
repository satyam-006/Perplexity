import { body, validationResult } from "express-validator";

const validate = (req, res, next) => {
  const errors = validationResult(req);
    if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
    }
    next();
};

export const noticeValidator = [
  body("notice").custom((value, { req }) => {
    if (!req.file) {
      throw new Error("No file provided");
    }
    return true;
  }),
  validate,
];