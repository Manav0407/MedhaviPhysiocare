const mongoose = require('mongoose');
const defaultServices = require('../utils/defaultServices');
const defaultWhyChooseUs = require('../utils/defaultWhyChooseUs');

const therapistProfileSchema = new mongoose.Schema(
  {
    // Hero section
    name: { type: String, default: 'Dr. Kshipra Gupta (PT)' },
    title: { type: String, default: 'BPT, MIAP | Certified Orthopaedic Manual & Dry Needling Therapist' },
    tagline: { type: String, default: 'Care That Connects - Results That Reflect' },
    taglineHighlight: { type: String, default: 'Results That Reflect' },
    heroSubtitle: { type: String, default: 'Expert physiotherapy, orthopaedic manual therapy, and dry needling care in Noida by Dr. Kshipra Gupta (PT).' },
    acceptingPatients: { type: Boolean, default: true },

    // Stats
    patientsCount: { type: String, default: '1500+' },
    yearsExperience: { type: String, default: '10+' },
    satisfactionRate: { type: String, default: '99%' },

    // Specializations shown on hero card
    specializations: { type: [String], default: ['Orthopaedic Manual Therapy', 'Dry Needling Therapy', 'BPT, MIAP Practitioner', 'Sports & Musculoskeletal Rehab'] },

    // About section
    bio: {
      type: [String],
      default: [
        'Dr. Kshipra Gupta (PT) is a highly experienced Physiotherapist (BPT, MIAP) and founder of Medhavi Physiocare in Noida.',
        'As a Certified Orthopaedic Manual Therapist and Certified Dry Needling Therapist, her patient-centric approach focuses on evidence-based techniques to eliminate pain, restore mobility, and enhance physical wellness.',
      ],
    },

    // Education timeline
    education: {
      type: [{ year: String, title: String, org: String, icon: String }],
      default: [
        { year: 'Graduate', title: 'Bachelor of Physiotherapy (BPT)', org: 'Recognized Institute', icon: '🎓' },
        { year: 'Registration', title: 'MIAP Member', org: 'Indian Association of Physiotherapists', icon: '🏅' },
        { year: 'Certified', title: 'Certified Orthopaedic Manual Therapist', org: 'Orthopaedic Manual Therapy Certification', icon: '📜' },
        { year: 'Certified', title: 'Certified Dry Needling Therapist', org: 'Dry Needling Therapy Institute', icon: '📋' },
      ],
    },

    // Memberships / certifications grid
    memberships: {
      type: [{ label: String, value: String }],
      default: [
        { label: 'Member', value: 'Indian Association of Physiotherapists (MIAP)' },
        { label: 'Certified', value: 'Certified Orthopaedic Manual Therapist' },
        { label: 'Certified', value: 'Certified Dry Needling Therapist' },
      ],
    },

    // Services
    services: {
      type: [{ icon: String, title: String, desc: String }],
      default: () => defaultServices.map(service => ({ ...service })),
    },
    whyChooseUs: {
      type: [String],
      default: () => [...defaultWhyChooseUs],
    },

    // Testimonials
    testimonials: {
      type: [{ name: String, text: String, rating: Number }],
      default: [
        { name: 'Pooja S.', text: 'Dr. Kshipra Gupta provided exceptional care for my chronic back pain. Her manual therapy sessions made a remarkable difference!', rating: 5 },
        { name: 'Rahul V.', text: 'The dry needling treatment at Medhavi Physiocare worked wonders for my neck stiffness. Highly recommended!', rating: 5 },
      ],
    },

    googleReviewImages: {
      type: [{
        mediaType: { type: String, enum: ['image'], default: 'image' },
        publicId: String,
        url: String,
        format: String,
        bytes: Number,
      }],
      default: [],
    },

    // Contact
    contact: {
      address: { type: String, default: 'A-168 LGF, Sector-41, Noida' },
      phone: { type: String, default: '+91-8448379801' },
      email: { type: String, default: 'medhaviphysiocare@gmail.com' },
      instagram: { type: String, default: 'medhaviphysiocare' },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('TherapistProfile', therapistProfileSchema);
