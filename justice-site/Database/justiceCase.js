const { Schema, model } = require('mongoose');

// لقطة المواطن وقت إنشاء القضية/الورقة (الاسم والرقم يظلون ثابتين حتى لو تغيرت الهوية بعدين)
const Citizen = new Schema({
    ref: String,          // "discordId:characterIndex"
    user: String,         // Discord user id
    name: String,
    number: String,
    job: String
}, { _id: false });

const Database = new Schema({
    guild: String,
    caseNo: { type: String, index: true },
    title: String,
    type: { type: String, default: 'جنائية' },
    status: { type: String, default: 'open' }, // open | review | judged | closed | dismissed
    plaintiffs: [Citizen],
    plaintiffText: String, // مثال: الحق العام / وزارة الداخلية
    defendants: [Citizen],
    description: String,
    createdBy: String,
    createdByName: String,
    timeline: [{
        at: { type: Date, default: Date.now },
        by: String, byName: String,
        kind: String,     // created | status | note
        text: String
    }]
}, { timestamps: true });

Database.index({ guild: 1, createdAt: -1 });
module.exports = model('justiceCase', Database);
