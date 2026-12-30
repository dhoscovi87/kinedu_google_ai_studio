// Show script errors on screen so problems are easy to report
window.addEventListener('error',e=>{let d=document.getElementById('err');if(!d){d=document.createElement('div');d.id='err';document.body.appendChild(d);}d.textContent='Error: '+(e.message||e)+(e.lineno?' (line '+e.lineno+')':'');});
