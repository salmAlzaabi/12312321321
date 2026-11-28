const { Schema, model } = require('mongoose');

const Database = new Schema({
    guild: String,
    serial: { type: String, index: true },
    type: String,            // مفتاح النوع من web/justice/config.js
    typeTitle: String,
    subject: String,
    body: String,
    extra: String,
    extraLabel: String,
    target: { ref: String, user: String, name: String, number: String, job: String },
    caseId: String,
    caseNo: String,
    issuedBy: String,
    issuedByName: String,
    issuedByRank: String
}, { timestamps: true });

Database.index({ guild: 1, createdAt: -1 });
module.exports = model('justiceDoc', Database);
