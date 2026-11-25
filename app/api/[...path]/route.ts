import { getChatGPTUser } from '../../chatgpt-auth';
import { handleStudyRequest } from '../../lib/study-service';
export const dynamic='force-dynamic';
async function handler(req:Request){return handleStudyRequest(req,await getChatGPTUser());}
export {handler as GET,handler as POST,handler as PATCH,handler as DELETE};
