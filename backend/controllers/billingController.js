const SessionBill = require('../models/SessionBill');
const Appointment = require('../models/Appointment');
const { uploadBillImage, deleteCloudinaryMedia } = require('../utils/cloudinaryMedia');

// @desc  Upload a bill image for a completed appointment (admin)
// @route POST /api/billing
const createBill = async (req, res, next) => {
  let uploadedImage;
  let billSaved = false;
  try {
    const { appointmentId } = req.body;
    if (!appointmentId)
      return res.status(400).json({ message: 'Select a completed appointment for this bill.' });
    if (!req.file)
      return res.status(400).json({ message: 'Upload an image of the bill.' });

    const appointment = await Appointment.findById(appointmentId).populate('patient');
    if (!appointment) return res.status(404).json({ message: 'Appointment not found' });
    if (appointment.status !== 'completed')
      return res.status(400).json({ message: 'Bills can only be uploaded for completed appointments.' });

    const existing = await SessionBill.findOne({ appointment: appointmentId });
    if (existing) return res.status(400).json({ message: 'A bill already exists for this appointment. Use update instead.' });

    uploadedImage = await uploadBillImage(req.file);

    const bill = new SessionBill({
      appointment: appointmentId,
      patient: appointment.patient._id,
      createdBy: req.user._id,
      billImage: uploadedImage,
    });

    const savedBill = await bill.save();
    billSaved = true;
    await savedBill.populate([
      { path: 'appointment', populate: { path: 'slot' } },
      { path: 'patient', select: 'name email phone' },
    ]);
    res.status(201).json(savedBill);
  } catch (error) {
    if (uploadedImage && !billSaved) {
      try {
        await deleteCloudinaryMedia(uploadedImage);
      } catch (cleanupError) {
        req.log?.error(
          { err: cleanupError, publicId: uploadedImage.publicId },
          'Failed to clean up an unsuccessful bill image upload'
        );
      }
    }
    next(error);
  }
};

// @desc  Get all bills (admin)
// @route GET /api/billing
const getAllBills = async (req, res, next) => {
  try {
    const bills = await SessionBill.find()
      .populate('patient', 'name email phone')
      .populate({ path: 'appointment', populate: { path: 'slot' } })
      .populate('lineItems.equipment', 'productName type')
      .sort({ createdAt: -1 });
    res.json(bills);
  } catch (error) {
    next(error);
  }
};

// @desc  Get single bill by id (admin or owner patient)
// @route GET /api/billing/:id
const getBillById = async (req, res, next) => {
  try {
    const bill = await SessionBill.findById(req.params.id)
      .populate('patient', 'name email phone')
      .populate({ path: 'appointment', populate: { path: 'slot' } })
      .populate('lineItems.equipment', 'productName type')
      .populate('createdBy', 'name');

    if (!bill) return res.status(404).json({ message: 'Bill not found' });

    // Patients can only view their own bills
    if (req.user.role === 'patient' && String(bill.patient._id) !== String(req.user._id))
      return res.status(403).json({ message: 'Not authorised' });

    if (req.user.role === 'patient') {
      const patientBill = bill.toObject();
      delete patientBill.notes;
      delete patientBill.createdBy;
      return res.json(patientBill);
    }

    res.json(bill);
  } catch (error) {
    next(error);
  }
};

// @desc  Get bill by appointment id (admin or owner patient)
// @route GET /api/billing/appointment/:appointmentId
const getBillByAppointment = async (req, res, next) => {
  try {
    const bill = await SessionBill.findOne({ appointment: req.params.appointmentId })
      .populate('patient', 'name email phone')
      .populate({ path: 'appointment', populate: { path: 'slot' } })
      .populate('lineItems.equipment', 'productName type')
      .populate('createdBy', 'name');

    if (!bill) return res.status(404).json({ message: 'No bill found for this appointment' });

    if (req.user.role === 'patient' && String(bill.patient._id) !== String(req.user._id))
      return res.status(403).json({ message: 'Not authorised' });

    if (req.user.role === 'patient') {
      const patientBill = bill.toObject();
      delete patientBill.notes;
      delete patientBill.createdBy;
      return res.json(patientBill);
    }

    res.json(bill);
  } catch (error) {
    next(error);
  }
};

// @desc  Get all bills for the logged-in patient
// @route GET /api/billing/my
const getMyBills = async (req, res, next) => {
  try {
    const bills = await SessionBill.find({ patient: req.user._id })
      .select('-notes -createdBy -patient')
      .populate({
        path: 'appointment',
        select: 'date startTime endTime',
      })
      .populate('lineItems.equipment', 'productName type')
      .sort({ createdAt: -1 })
      .lean();
    res.json(bills);
  } catch (error) {
    next(error);
  }
};

// @desc  Replace or add the bill image for an existing bill (admin)
// @route PUT /api/billing/:id/image
const updateBillImage = async (req, res, next) => {
  let uploadedImage;
  let saved = false;
  try {
    if (!req.file)
      return res.status(400).json({ message: 'Upload an image of the bill.' });

    const bill = await SessionBill.findById(req.params.id);
    if (!bill) return res.status(404).json({ message: 'Bill not found' });

    uploadedImage = await uploadBillImage(req.file);
    const previousImage = bill.billImage;
    bill.billImage = uploadedImage;
    await bill.save();
    saved = true;

    if (previousImage?.publicId) {
      try {
        await deleteCloudinaryMedia(previousImage);
      } catch (error) {
        req.log?.error(
          { err: error, publicId: previousImage.publicId },
          'Old bill image could not be deleted from Cloudinary'
        );
        return res.status(202).json({
          bill,
          warning: 'The new bill image is active, but the previous Cloudinary file could not be deleted.',
        });
      }
    }

    await bill.populate([
      { path: 'appointment', populate: { path: 'slot' } },
      { path: 'patient', select: 'name email phone' },
    ]);
    res.json(bill);
  } catch (error) {
    if (uploadedImage && !saved) {
      try {
        await deleteCloudinaryMedia(uploadedImage);
      } catch (cleanupError) {
        req.log?.error(
          { err: cleanupError, publicId: uploadedImage.publicId },
          'Failed to clean up an unsuccessful bill image replacement'
        );
      }
    }
    next(error);
  }
};

// @desc  Delete bill (admin)
// @route DELETE /api/billing/:id
const deleteBill = async (req, res, next) => {
  try {
    const bill = await SessionBill.findById(req.params.id);
    if (!bill) return res.status(404).json({ message: 'Bill not found' });
    await SessionBill.deleteOne({ _id: bill._id });
    if (bill.billImage?.publicId) {
      try {
        await deleteCloudinaryMedia(bill.billImage);
      } catch (error) {
        req.log?.error(
          { err: error, publicId: bill.billImage.publicId },
          'Bill was deleted but its image could not be deleted from Cloudinary'
        );
        return res.status(202).json({
          message: 'Bill deleted',
          warning: 'The bill was removed, but its Cloudinary image could not be deleted.',
        });
      }
    }
    res.json({ message: 'Bill deleted' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createBill,
  getAllBills,
  getBillById,
  getBillByAppointment,
  getMyBills,
  updateBillImage,
  deleteBill,
};
