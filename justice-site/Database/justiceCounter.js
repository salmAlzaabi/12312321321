const { Schema, model } = require('mongoose');
const Database = new Schema({ key: { type: String, unique: true }, seq: { type: Number, default: 0 } });
const Counter = model('justiceCounter', Database);

// رقم تسلسلي ذري لكل سنة: next('C', 2026) -> 1, 2, 3 ...
Counter.next = async (prefix, year) => {
    const d = await Counter.findOneAndUpdate({ key: `${prefix}-${year}` }, { $inc: { seq: 1 } }, { new: true, upsert: true });
    return d.seq;
};
module.exports = Counter;
