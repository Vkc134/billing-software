import mongoose from "mongoose";

const dayInOutSchema = new mongoose.Schema({
  user: { type: String, required: true },
  type: { type: String, enum: ["IN", "OUT"], required: true },
  timestamp: { type: Date, required: true },
  day: { type: String, required: true }, // format YYYY-MM-DD
  note: { type: String },
});

const DayInOut = mongoose.model("DayInOut", dayInOutSchema);
export default DayInOut;
