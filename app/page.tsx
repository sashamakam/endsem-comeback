import { getChatGPTUser, chatGPTSignInPath } from './chatgpt-auth';
import { isSiteAdmin } from './lib/site-admin';
import StudyApp from './study-app';
export const dynamic = 'force-dynamic';
export default async function Page(){
 const user=await getChatGPTUser();
 return <StudyApp viewer={user?{name:user.fullName||'Student',id:user.userId,isAdmin:isSiteAdmin(user)}:null} signIn={chatGPTSignInPath('/')} />;
}
