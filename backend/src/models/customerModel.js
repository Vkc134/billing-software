import mongoose from 'mongoose';
const customerSchema = new mongoose.Schema({ name:{type:String,required:true}, email:String, phone:String, address:String, gstin:String }, {timestamps:true});
export default mongoose.model('Customer', customerSchema);
