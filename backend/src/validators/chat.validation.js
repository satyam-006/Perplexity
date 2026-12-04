import { body, validationResult } from "express-validator";

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
};

export const chatValidator = [
  body("message")
    .isLength({ min: 2, max: 1000 })
    .withMessage("Message must be between 2 and 1000 characters long"),
  validate,
];
