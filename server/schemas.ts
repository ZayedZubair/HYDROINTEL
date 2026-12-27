import { z } from 'zod';

export const predictionSchema = z.object({
  location: z.string().trim().min(2, 'Location is required').max(80),
  rainfallMm: z
    .number()
    .finite()
    .min(0, 'Rainfall cannot be negative')
    .max(1000, 'Rainfall value out of range (0–1000 mm)'),
  riverWaterLevelM: z
    .number()
    .finite()
    .min(0, 'River water level cannot be negative')
    .max(30, 'River water level out of range (0–30 m)'),
  soilMoisturePct: z
    .number()
    .finite()
    .min(0, 'Soil moisture must be 0–100%')
    .max(100, 'Soil moisture must be 0–100%'),
  humidityPct: z
    .number()
    .finite()
    .min(0, 'Humidity must be 0–100%')
    .max(100, 'Humidity must be 0–100%'),
  temperatureC: z
    .number()
    .finite()
    .min(-20, 'Temperature out of range (-20 to 60 °C)')
    .max(60, 'Temperature out of range (-20 to 60 °C)'),
  previousFloodOccurrence: z.boolean(),
  drainageCondition: z.enum(['Good', 'Average', 'Poor']),
  modelType: z.enum(['random_forest', 'logistic_regression']).default('random_forest'),
});

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(80),
  email: z.string().trim().email('Please enter a valid email address').max(120),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  city: z.string().trim().max(60).optional(),
  organization: z.string().trim().max(100).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(80).optional(),
  city: z.string().trim().min(2).max(60).optional(),
  organization: z.string().trim().max(100).optional(),
  preferences: z
    .object({
      theme: z.enum(['dark', 'light']).optional(),
      alertTips: z.boolean().optional(),
      defaultLocation: z.string().trim().max(60).optional(),
      defaultModel: z.enum(['random_forest', 'logistic_regression']).optional(),
    })
    .optional(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
});

export const resetPasswordSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  code: z.string().trim().length(6, 'Verification code must be 6 digits'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters').max(128),
});

export const savedLocationSchema = z.object({
  name: z.string().trim().min(2, 'Location name is required').max(80),
  region: z.string().trim().max(100).default('Pakistan'),
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
});

export const contactSchema = z.object({
  name: z.string().trim().min(2, 'Contact name is required').max(80),
  relation: z.string().trim().min(1, 'Relation is required').max(50),
  phone: z.string().trim().min(3, 'Phone number is required').max(40),
  notes: z.string().trim().max(160).optional(),
});

export const assistantSchema = z.object({
  message: z.string().trim().min(1, 'Please enter a question').max(2000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(2000),
      })
    )
    .max(12)
    .optional(),
  predictionContext: z
    .object({
      id: z.string().max(100).optional(),
      riskCategory: z.enum(['Low', 'Moderate', 'High', 'Severe']),
      riskScore: z.number().finite().min(0).max(100),
      input: z.object({
        location: z.string().max(80),
        rainfallMm: z.number().finite(),
        riverWaterLevelM: z.number().finite(),
        soilMoisturePct: z.number().finite(),
        drainageCondition: z.enum(['Good', 'Average', 'Poor']),
      }),
      contributingFactors: z
        .array(
          z.object({
            factor: z.string().max(80),
            rawValue: z.string().max(60),
            impactScore: z.number().finite(),
          })
        )
        .max(10),
    })
    .passthrough()
    .nullable()
    .optional(),
  weatherContext: z
    .object({
      locationName: z.string().max(80),
      temperatureC: z.number().finite(),
      condition: z.string().max(60),
      rainMm: z.number().finite(),
      humidityPct: z.number().finite(),
      maxForecastRainMm: z.number().finite().optional(),
    })
    .nullable()
    .optional(),
});
