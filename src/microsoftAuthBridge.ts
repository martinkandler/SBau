import {broadcastResponseToMainFrame} from '@azure/msal-browser/redirect-bridge';

void broadcastResponseToMainFrame().catch(()=>{
 const status=document.querySelector('p');
 if(status)status.textContent='Die Microsoft-Anmeldung konnte nicht abgeschlossen werden.';
});
