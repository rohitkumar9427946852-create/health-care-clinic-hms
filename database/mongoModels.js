/**
 * Health Care Clinic — MongoDB Mongoose Models
 * Collections: users, doctors, appointments, leads, reports, feedback, clinicSettings
 *
 * Uses createModels(mongoose) factory so backend/node_modules/mongoose is reused cleanly
 * with zero duplicate node_modules inside database/.
 */

export function createModels(mongoose) {
  const userSchema = new mongoose.Schema(
    {
      id: { type: String, required: true, unique: true },
      uniqueCode: { type: String, sparse: true, unique: true },
      name: { type: String, required: true },
      email: { type: String, sparse: true, unique: true, lowercase: true },
      phone: { type: String, default: '' },
      password: { type: String, required: true },
      role: { type: String, enum: ['admin', 'doctor', 'patient', 'staff'], default: 'patient' },
      dateOfBirth: String,
      gender: String,
      bloodGroup: String,
      address: String,
      emergencyContact: String,
      insuranceId: String,
      medicalNotes: String,
      specialization: String,
      licenseNumber: String,
      linkedDoctorId: String,
      avatarColor: String,
      lastLoginAt: Date,
    },
    { timestamps: true }
  );

  const doctorSchema = new mongoose.Schema(
    {
      id: { type: String, required: true, unique: true },
      name: { type: String, required: true },
      specialty: { type: String, required: true },
      department: String,
      qualifications: String,
      experienceYears: { type: Number, default: 0 },
      fee: { type: Number, default: 500 },
      room: String,
      phone: String,
      email: String,
      rating: { type: Number, default: 5.0 },
      reviewCount: { type: Number, default: 0 },
      status: { type: String, default: 'Available' },
      availableDays: [String],
      timeSlots: [String],
      languages: [String],
      bio: String,
      avatarInitials: String,
      avatarGradient: String,
    },
    { timestamps: true }
  );

  const appointmentSchema = new mongoose.Schema(
    {
      id: { type: String, required: true, unique: true },
      serialNo: { type: Number, default: 1 },
      patientName: { type: String, required: true },
      patientPhone: { type: String, required: true },
      patientEmail: String,
      patientId: String,
      patientAge: Number,
      patientGender: String,
      patientBloodGroup: String,
      patientAddress: String,
      patientAllergies: String,
      emergencyContact: String,
      visitType: { type: String, default: 'New Visit' },
      doctorId: { type: String, required: true },
      doctorName: String,
      specialty: String,
      date: { type: String, required: true },
      timeSlot: { type: String, required: true },
      reason: String,
      status: { type: String, default: 'Confirmed' },
      source: { type: String, default: 'WhatsApp Bot' },
      calendarSynced: { type: Boolean, default: true },
      calendarEventId: String,
      sheetSynced: { type: Boolean, default: true },
      reminder24hSent: { type: Boolean, default: false },
      reminder2hSent: { type: Boolean, default: false },
      followUpSent: { type: Boolean, default: false },
      reviewRequested: { type: Boolean, default: false },
      paymentMode: { type: String, default: 'Pay at Clinic' },
      paymentStatus: { type: String, default: 'Pay at Clinic' },
      paymentRef: String,
      consultationFee: Number,
      forwardedFromDoctorId: String,
      forwardedFromDoctorName: String,
      forwardedNote: String,
      notes: String,
    },
    { timestamps: true }
  );

  const leadSchema = new mongoose.Schema(
    {
      id: { type: String, required: true, unique: true },
      name: { type: String, required: true },
      phone: { type: String, required: true },
      email: String,
      source: { type: String, default: 'Website Form' },
      interest: String,
      stage: { type: String, default: 'New Lead' },
      assignedTo: String,
      preferredSlot: String,
      notes: String,
      sheetRowNumber: Number,
    },
    { timestamps: true }
  );

  const reportSchema = new mongoose.Schema(
    {
      id: { type: String, required: true, unique: true },
      patientId: String,
      patientName: { type: String, required: true },
      patientEmail: String,
      patientPhone: String,
      patientAge: Number,
      patientGender: String,
      patientBloodGroup: String,
      referredBy: String,
      centre: String,
      labInCharge: String,
      symptoms: [String],
      externalFileUrl: String,
      doctorId: String,
      doctorName: String,
      title: { type: String, required: true },
      category: String,
      date: String,
      status: { type: String, default: 'Normal' },
      fileName: String,
      fileSize: String,
      summary: String,
      metrics: [
        {
          group: String,
          label: String,
          value: String,
          reference: String,
          flag: String,
        },
      ],
      whatsappNotified: { type: Boolean, default: false },
    },
    { timestamps: true }
  );

  const feedbackSchema = new mongoose.Schema(
    {
      id: { type: String, required: true, unique: true },
      patientName: { type: String, required: true },
      patientEmail: String,
      doctorId: String,
      doctorName: String,
      appointmentId: String,
      rating: { type: Number, min: 1, max: 5, required: true },
      category: String,
      comment: String,
      googleReviewClicked: { type: Boolean, default: false },
      source: { type: String, default: 'Patient Portal' },
    },
    { timestamps: true }
  );

  const clinicSettingsSchema = new mongoose.Schema(
    {
      key: { type: String, default: 'default', unique: true },
      clinicName: String,
      tagline: String,
      phone: String,
      email: String,
      address: String,
      workingHours: String,
      currency: { type: String, default: '₹' },
      whatsappNumber: String,
      googleCalendarId: String,
      googleSheetUrl: String,
      googleReviewUrl: String,
      n8nWebhookUrl: String,
      upiId: String,
      mapUrl: String,
      instagramUrl: String,
      facebookUrl: String,
      youtubeUrl: String,
      timezone: { type: String, default: 'Asia/Kolkata' },
    },
    { timestamps: true }
  );

  const attendanceSchema = new mongoose.Schema(
    {
      id: { type: String, required: true, unique: true },
      userId: { type: String, required: true },
      userName: String,
      role: { type: String, enum: ['doctor', 'staff'], default: 'staff' },
      date: { type: String, required: true },
      shift: String,
      checkIn: String,
      checkOut: String,
      hoursWorked: { type: Number, default: 0 },
      status: { type: String, default: 'Present' },
      notes: String,
    },
    { timestamps: true }
  );

  const otScheduleSchema = new mongoose.Schema(
    {
      id: { type: String, required: true, unique: true },
      patientName: { type: String, required: true },
      patientPhone: String,
      doctorId: { type: String, required: true },
      doctorName: String,
      procedure: { type: String, required: true },
      room: String,
      date: { type: String, required: true },
      time: String,
      duration: String,
      status: { type: String, default: 'Scheduled' },
      notes: String,
    },
    { timestamps: true }
  );

  const salarySchema = new mongoose.Schema(
    {
      userId: { type: String, required: true, unique: true },
      name: String,
      role: { type: String, enum: ['doctor', 'staff'], default: 'staff' },
      title: String,
      baseSalary: { type: Number, default: 0 },
      consultationSharePct: { type: Number, default: 0 },
      bonus: { type: Number, default: 0 },
      deductions: { type: Number, default: 0 },
      paymentStatus: { type: String, default: 'Pending' },
      lastPaidDate: String,
    },
    { timestamps: true }
  );

  const prescriptionSchema = new mongoose.Schema(
    {
      id: { type: String, required: true, unique: true },
      patientId: String,
      patientName: { type: String, required: true },
      patientPhone: String,
      patientEmail: String,
      patientAge: Number,
      patientGender: String,
      patientBloodGroup: String,
      patientAllergies: String,
      doctorId: { type: String, required: true },
      doctorName: String,
      date: { type: String, required: true },
      chiefComplaints: [String],
      diagnosis: String,
      vitals: String,
      medicines: [
        {
          name: String,
          dosage: String,
          timing: String,
          food: String,
          duration: String,
        },
      ],
      advice: String,
      nextFollowUpDate: String,
      followUpReminderSent: { type: Boolean, default: false },
    },
    { timestamps: true }
  );

  const invoiceSchema = new mongoose.Schema(
    {
      id: { type: String, required: true, unique: true },
      patientId: String,
      patientName: { type: String, required: true },
      patientPhone: String,
      doctorId: String,
      doctorName: String,
      date: { type: String, required: true },
      items: [
        {
          label: String,
          category: String,
          qty: Number,
          rate: Number,
        },
      ],
      discount: { type: Number, default: 0 },
      totalAmount: { type: Number, default: 0 },
      paymentMode: { type: String, default: 'Cash' },
      paymentStatus: { type: String, default: 'Paid' },
      paymentRef: String,
      notes: String,
    },
    { timestamps: true }
  );

  const expenseSchema = new mongoose.Schema(
    {
      id: { type: String, required: true, unique: true },
      date: { type: String, required: true },
      title: { type: String, required: true },
      category: { type: String, default: 'Clinic Supplies' },
      amount: { type: Number, required: true },
      paymentMode: { type: String, default: 'Cash' },
      notes: String,
    },
    { timestamps: true }
  );

  return {
    UserModel: mongoose.models.User || mongoose.model('User', userSchema),
    DoctorModel: mongoose.models.Doctor || mongoose.model('Doctor', doctorSchema),
    AppointmentModel:
      mongoose.models.Appointment || mongoose.model('Appointment', appointmentSchema),
    LeadModel: mongoose.models.Lead || mongoose.model('Lead', leadSchema),
    ReportModel: mongoose.models.Report || mongoose.model('Report', reportSchema),
    FeedbackModel: mongoose.models.Feedback || mongoose.model('Feedback', feedbackSchema),
    ClinicSettingsModel:
      mongoose.models.ClinicSettings || mongoose.model('ClinicSettings', clinicSettingsSchema),
    AttendanceModel: mongoose.models.Attendance || mongoose.model('Attendance', attendanceSchema),
    OTScheduleModel: mongoose.models.OTSchedule || mongoose.model('OTSchedule', otScheduleSchema),
    SalaryModel: mongoose.models.Salary || mongoose.model('Salary', salarySchema),
    PrescriptionModel:
      mongoose.models.Prescription || mongoose.model('Prescription', prescriptionSchema),
    InvoiceModel: mongoose.models.Invoice || mongoose.model('Invoice', invoiceSchema),
    ExpenseModel: mongoose.models.Expense || mongoose.model('Expense', expenseSchema),
  };
}
