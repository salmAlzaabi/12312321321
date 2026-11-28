const { Schema, model } = require('mongoose');

const Database = new Schema({
    guild: String,
    user: String,

    first_character: { type: Boolean, default: true },
    second_character: { type: Boolean, default: true },
    third_character: { type: Boolean, default: true },
    another_character: { type: Boolean, default: false },

    characters: [{
        cash: { type: Number, default: 0 },
        bank: { type: Number, default: 5000 },

        id: {
            type: Object,
            default: {
                first: "",
                last: "",
                date: "",
                place: "",
                gender: "",
                number: 0,
                job: "citizen",
                accepted: false,
                police_data: { code: 0, sector: "", rank: "", wings: "", notes: "" },
                paramedic_data: { code: 0, sector: "", rank: "", wings: "", notes: "" },
                justice_data: { code: 0, department: "", rank: "", specialization: "", notes: "" },
                mdt: ""
            }
        },

        vehicle_reservations: [{
            carId: String,
            carName: String,
            playerId: Number,
            playerName: String,
            duration: String,
            reason: String,
            carImage: String,
            reservedAt: Date,
            released: { type: Boolean, default: false },
            releaseReason: String
        }],

        planeRentals: [{
            planeName: String,
            planeImage: String,
            durationHours: Number,
            duration: String,
            price: Number,
            rentedAt: Date,
            expiresAt: Date
        }],

        inv: { type: Array, default: [] },
        builds: { type: Array, default: [] },
        cars: { type: Array, default: [] },
        twitter: String,
        contacts: { type: Array, default: [] },
        headquarters: { type: Array, default: [] },
        messages: { type: Array, default: [] },

        fakeIds: { type: Array, default: [] },
        activeFakeId: { type: String, default: null }, // يخزن ref (وليس index) عشان يضل صحيح بعد الحذف/النقل

        // نظام الخبرة الإجرامية (يتعدل فقط عبر configs/criminalXP.js بعمليات updateOne ذرية)
        // بدون default عمداً حتى ما يكتب save() قديم قيم صفرية فوق الخبرة
        criminal: { type: Object, default: undefined },

        clamped: { type: Boolean, default: false },
        clamp_before: { type: Boolean, default: false },
        deadProtection: { type: Boolean, default: false },

        prison: {
            status: { type: Boolean, default: false },
            reason: String,
            by: String,
            time: Number,
            startedAt: Date
        },

        jailCount: { type: Number, default: 0 },

        police_points: {
            type: Array,
            default: [
                { name: "login", value: 0 },
                { name: "claim_report", value: 0 },
                { name: "status", value: 0 },
                { name: "prison", value: 0 },
                { name: "others", value: 0 }
            ]
        },

        paramedic_points: {
            type: Array,
            default: [
                { name: "login", value: 0 },
                { name: "claim_report", value: 0 },
                { name: "status", value: 0 },
                { name: "others", value: 0 }
            ]
        },

        justice_points: {
            type: Array,
            default: [
                { name: "login", value: 0 },
                { name: "cases_handled", value: 0 },
                { name: "court_sessions", value: 0 },
                { name: "others", value: 0 }
            ]
        },

        violations: [{
            officer: String,
            reason: String,
            amount: Number,
            date: { type: Date, default: Date.now },
            paid: { type: Boolean, default: false }
        }],

        serviceBlocked: {
            status: { type: Boolean, default: false },
            type: { type: String, default: null }
        },

        bankAccount: {
            name: { type: String, default: null },
            pin: { type: String, default: null },
            iban: { type: String, default: null }
        },

        transferHistory: [{
            amount: Number,
            date: { type: Date, default: Date.now },
            reason: String
        }],

        phonePin:   { type: String,  default: null },
        phoneSetup: { type: Boolean, default: false },

        lastSalary: { type: Number, default: 0 },

// =================== Job System ===================
        jobXP:             { type: Number,  default: 0 },
        jobLevel:          { type: Number,  default: 1 },
        jobXPFish:         { type: Number,  default: 0 },
        jobLevelFish:      { type: Number,  default: 1 },
        jobXPWood:         { type: Number,  default: 0 },
        jobLevelWood:      { type: Number,  default: 1 },
        jobXPRecycle:      { type: Number,  default: 0 },
        jobLevelRecycle:   { type: Number,  default: 1 },
        jobXPShipping:     { type: Number,  default: 0 },
        jobLevelShipping:  { type: Number,  default: 1 },
        jobFatigue:        { type: Number,  default: 0 },
        fatigueExhausted:         { type: Boolean, default: false },
        fatigueExhaustedFish:     { type: Boolean, default: false },
        fatigueExhaustedWood:     { type: Boolean, default: false },
        fatigueExhaustedRecycle:  { type: Boolean, default: false },
        fatigueExhaustedShipping: { type: Boolean, default: false },
        fatigueResetAt:    { type: Number,  default: 0 },
        jobToolHealth: {
            axe:              { type: Number, default: 100 },
            pickaxe:          { type: Number, default: 100 },
            sinara:           { type: Number, default: 100 },
            recycling_gloves: { type: Number, default: 100 },
            barcode_scanner:  { type: Number, default: 100 }
        }
    }],

    points: {
        id:          { type: Number, default: 0 },
        gmc:         { type: Number, default: 0 },
        start_game:  { type: Number, default: 0 },
        join_game:   { type: Number, default: 0 },
        take_ticket: { type: Number, default: 0 },
        take_report: { type: Number, default: 0 },
        others:      { type: Number, default: 0 },
        tf3el:       { type: Number, default: 0 },
        deductions:  { type: Number, default: 0 } // الخصم — يُخزَّن كقيمة سالبة عشان كل مجاميع النقاط تشتغل تلقائياً
    }
});

// فهرس لتسريع البحث (غير فريد، ما يغير أي سلوك) — بدونه كل findOne({guild,user}) يمسح كل اللاعبين
Database.index({ guild: 1, user: 1 });

module.exports = model("userBase", Database);
