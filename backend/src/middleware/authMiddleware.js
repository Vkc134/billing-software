import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import User from '../models/userModel.js';
dotenv.config();

export const authMiddleware = async (req, res, next) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).json({ message: "No token provided" });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || "secret");
    // decoded: { id, role, iat, exp }
    // Optionally attach DB user:
    const user = await User.findById(decoded.id).select('-password');
    if (!user) return res.status(401).json({ message: "Invalid token: user not found" });
    req.user = { id: user._id, role: user.role, name: user.name, email: user.email };
    next();
  } catch (err) {
    return res.status(401).json({ message: "Invalid token" });
  }
};
