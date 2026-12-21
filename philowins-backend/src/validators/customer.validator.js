const { z } = require('zod');

const createAddressSchema = z.object({
  name: z.string().trim().min(2).max(30, 'Name max length is 30 chars (existing DB limit).'),
  houseNo: z.string().trim().min(1).max(10, 'HouseNo max length is 10 chars (existing DB limit).'),
  street: z.string().trim().min(1).max(20, 'Street max length is 20 chars (existing DB limit).'),
  village: z.string().trim().max(20, 'Village/Township max length is 20 chars.').default(''),
  city: z.string().trim().min(1).max(20, 'City max length is 20 chars (existing DB limit).'),
  district: z.string().trim().min(1).max(20, 'District max length is 20 chars (existing DB limit).'),
  state: z.string().trim().min(1).max(20, 'State max length is 20 chars (existing DB limit).'),
  country: z.string().trim().min(2).max(10, 'Country max length is 10 chars (existing DB limit).').default('India'),
  phone1: z.string().trim().regex(/^[0-9]{10,15}$/, 'Primary phone must be 10 to 15 digits.'),
  phone2: z
    .string()
    .trim()
    .max(15)
    .optional()
    .default(''),
  pincode: z.string().trim().regex(/^[0-9]{5,10}$/, 'Pincode must be 5 to 10 digits.'),
  isDefault: z.boolean().optional().default(false),
});

module.exports = { createAddressSchema };
