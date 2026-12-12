import { Router } from 'express';
import { chatWithAssistant } from '../controllers/ai.controller';
import { authenticate } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { aiChatSchema } from '../validators/ai.validator';

const router = Router();

router.use(authenticate);
router.post('/chat', validateBody(aiChatSchema), chatWithAssistant);

export default router;
