import { Router } from 'express';
import {
  register,
  login,
  getProfile,
  updateProfile,
  changeOwnPassword,
  checkRecoveryOptions,
  requestSupportRecovery,
  resetPasswordWithMfa
} from '../controllers/authController.js';
import { setupMfa, verifySetupMfa, disableMfa, loginMfa } from '../controllers/mfaController.js';
import { requireAuth } from '../middlewares/authMiddleware.js';

const router = Router();

router.post('/register', register);
router.post('/login', login);

// Recuperación y restablecimiento de contraseña
router.post('/check-recovery', checkRecoveryOptions);
router.post('/request-recovery', requestSupportRecovery);
router.post('/reset-password-mfa', resetPasswordWithMfa);

// Rutas de Autenticación de Dos Pasos (MFA)
router.post('/mfa/validate', loginMfa);
router.post('/mfa/setup', requireAuth, setupMfa);
router.post('/mfa/enable', requireAuth, verifySetupMfa);
router.post('/mfa/disable', requireAuth, disableMfa);

router.get('/profile', requireAuth, getProfile);
router.put('/profile', requireAuth, updateProfile);
router.post('/change-password', requireAuth, changeOwnPassword);

export default router;
