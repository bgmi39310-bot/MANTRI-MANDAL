// GitHub UI Event Listeners
$("ghRefreshRepos").onclick=()=>work(loadAllRepos);
$("ghRepoList").onchange=async()=>{
  $("repo").value=$("ghRepoList").value;
  try{localStorage.setItem("mm-repo",$("repo").value)}catch(e){}
  updateRepoBadge();
  await loadBranches().catch(()=>{});
  await loadRepoTree().catch(()=>{});
};
$("ghBranchList").onchange=async()=>{currentBranch=$("ghBranchList").value;updateRepoBadge();await loadRepoTree().catch(()=>{});};
$("ghCreateRepo").onclick=()=>work(async()=>{const d=await createNewRepo($("ghNewRepoName").value,$("ghNewRepoPriv").value==="true");$("ghNewRepoName").value="";alert("✅ Nayi Repo Ban Gayi: "+d.full_name);});
$("ghEnablePages").onclick=()=>work(enableGitHubPages);
$("ghCreateBranch").onclick=()=>work(createBranch);
$("ghLoadTree").onclick=()=>work(loadRepoTree);
$("ghCloseViewer").onclick=()=>$("ghFileViewer").hidden=true;
$("ghSaveEditedFile").onclick=()=>work(async()=>{
  const path=$("ghViewingName").dataset.path;
  await pushFilesToGitHub([{path,content:$("ghFileContent").value}],true);
  $("ghFileViewer").hidden=true;
});
$("ghSendToAI").onclick=()=>{
  const path=$("ghViewingName").dataset.path;
  code=$("ghFileContent").value;
  filesToPush=[{path,content:code}];
  task="File "+path+" ko update karo";
  $("ghFileViewer").hidden=true;
  tabs[1].click();
  $("after").hidden=false;
  say("📄 File "+path+" AI editor mein load ho gayi hai. Neeche badlav likhkar 'Badlav karo' dabayein.");
};
$("ghUploadAsset").onclick=()=>work(uploadBinaryAssets);
$("ghLoadCommits").onclick=()=>work(loadCommitHistory);
$("ghAddIssue").onclick=()=>work(async()=>{
  const r=activeRepo(),title=$("ghIssueTitle").value.trim();if(!r||!title)return;
  await ghApi("/repos/"+r+"/issues",{method:"POST",body:JSON.stringify({title})});
  $("ghIssueTitle").value="";await loadIssues();
});
$("ghLoadIssues").onclick=()=>work(loadIssues);
$("ghDeleteRepo").onclick=()=>work(async()=>{
  const r=activeRepo();if(!r)return;
  if(!confirm("⚠️ KHATRA: Kya aap poori repository '"+r+"' ko hamesha ke liye delete karna chahte hain?"))return;
  await ghApi("/repos/"+r,{method:"DELETE"});
  $("repo").value="";$("ghRepoList").innerHTML="";updateRepoBadge();
  alert("🗑️ Repo delete ho gayi.");
});

