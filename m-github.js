// --- GITHUB REST API & REPO MANAGER (m-github.js) ---

function sanitizeRepoPath(rawPath) {
  let p = String(rawPath || "")
    .trim()
    .replace(/^["'`]+|["'`]+$/g, "")
    .replace(/^\/+/, "")
    .replace(/\s+/g, "");
  if (!p || p.includes("..") || p.includes("<") || p.includes(">")) return "";
  if (/\.[A-Za-z]$/.test(p)) {
    p = p.replace(/\.[A-Za-z]$/, ".js");
  }
  return p;
}

function ghHeaders() {
  const t = ($("token")?.value || "").trim();
  if (!t) throw new Error("Settings mein GitHub Token dalein.");
  return {
    Authorization: "Bearer " + t,
    "Content-Type": "application/json",
    Accept: "application/vnd.github+json"
  };
}

function activeRepo() {
  return (($("ghRepoList")?.value || $("repo")?.value || "")).trim();
}

function updateRepoBadge() {
  const r = activeRepo();
  if ($("activeRepoBadge")) {
    $("activeRepoBadge").textContent = r ? (r + " [" + currentBranch + "]") : "No Repo";
  }
}

async function ghApi(endpoint, opt = {}) {
  const url = endpoint.startsWith("http") ? endpoint : "https://api.github.com" + endpoint;
  let r;
  try {
    r = await fetch(url, {
      ...opt,
      cache: "no-store",
      headers: { ...ghHeaders(), ...(opt.headers || {}) }
    });
  } catch (err) {
    throw new Error("GitHub network fetch fail: " + (err?.message || "Internet ya CORS/blocked request"));
  }
  if (r.status === 204) return null;
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    throw new Error("GitHub (" + r.status + "): " + (d.message || "Request fail"));
  }
  return d;
}

async function loadAllRepos() {
  const listEl = $("ghRepoList");
  if (!listEl) return;
  listEl.innerHTML = '<option value="">Loading repos...</option>';
  const repos = await ghApi("/user/repos?per_page=100&sort=updated");
  const saved = ($("repo")?.value || "").trim();
  listEl.replaceChildren(...repos.map(r => new Option((r.private ? "🔒 " : "🌐 ") + r.full_name, r.full_name)));
  if (saved && repos.some(r => r.full_name === saved)) {
    listEl.value = saved;
  } else if (repos.length) {
    listEl.value = repos[0].full_name;
    if ($("repo")) $("repo").value = repos[0].full_name;
  }
  updateRepoBadge();
  await loadBranches();
  await loadRepoTree();
}

async function createNewRepo(name, isPrivate = false, desc = "Created by Mantrimandal AI") {
  const clean = String(name || "")
    .trim()
    .replace(/^[^/]+\//, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-");
  if (!clean) throw new Error("Repo ka sahi naam likhein.");
  const d = await ghApi("/user/repos", {
    method: "POST",
    body: JSON.stringify({ name: clean, private: Boolean(isPrivate), description: desc, auto_init: true })
  });
  if ($("repo")) $("repo").value = d.full_name;
  try { localStorage.setItem("mm-repo", d.full_name); } catch (e) {}
  if (typeof push === "function") push();
  await loadAllRepos();
  if ($("ghRepoList")) $("ghRepoList").value = d.full_name;
  currentBranch = d.default_branch || "main";
  updateRepoBadge();
  return d;
}

async function enableGitHubPages() {
  const r = activeRepo();
  if (!r) throw new Error("Pehle repo chunein.");
  try {
    const d = await ghApi("/repos/" + r + "/pages", {
      method: "POST",
      body: JSON.stringify({ source: { branch: currentBranch, path: "/" } })
    });
    if ($("ghPagesUrl")) $("ghPagesUrl").textContent = "✅ Live URL: " + d.html_url;
  } catch (e) {
    const info = await ghApi("/repos/" + r + "/pages").catch(() => null);
    if (info?.html_url && $("ghPagesUrl")) {
      $("ghPagesUrl").textContent = "🌐 Pehle se Live hai: " + info.html_url;
    } else {
      throw e;
    }
  }
}

async function loadBranches() {
  const r = activeRepo();
  if (!r) return;
  const branches = await ghApi("/repos/" + r + "/branches");
  const sel = $("ghBranchList");
  if (!sel) return;
  sel.replaceChildren(...branches.map(b => new Option(b.name, b.name)));
  if (branches.some(b => b.name === currentBranch)) {
    sel.value = currentBranch;
  } else if (branches.length) {
    currentBranch = branches[0].name;
    sel.value = currentBranch;
  }
  updateRepoBadge();
}

async function createBranch() {
  const r = activeRepo();
  const nb = ($("ghNewBranch")?.value || "").trim().replace(/[^a-zA-Z0-9._/-]+/g, "-");
  if (!r || !nb) return say("Repo aur nayi branch ka naam likhein.");
  const refData = await ghApi("/repos/" + r + "/git/ref/heads/" + encodeURIComponent(currentBranch));
  await ghApi("/repos/" + r + "/git/refs", {
    method: "POST",
    body: JSON.stringify({ ref: "refs/heads/" + nb, sha: refData.object.sha })
  });
  currentBranch = nb;
  if ($("ghNewBranch")) $("ghNewBranch").value = "";
  await loadBranches();
  say("✅ Nayi branch ban gayi: " + nb);
}

async function loadRepoTree() {
  const r = activeRepo();
  if (!r) return;
  const sub = sanitizeRepoPath($("ghPathFilter")?.value || "");
  const listEl = $("ghFileList");
  if (!listEl) return;
  listEl.innerHTML = '<div class="item-row"><span>Loading files...</span></div>';
  try {
    const items = await ghApi("/repos/" + r + "/contents/" + encodeURI(sub) + "?ref=" + encodeURIComponent(currentBranch));
    const arr = Array.isArray(items) ? items : [items];
    repoFilesCache = arr.map(x => x.path).filter(Boolean);
    listEl.innerHTML = "";
    if (sub) {
      const upRow = document.createElement("div");
      upRow.className = "item-row";
      upRow.innerHTML = "<span>⬆️ .. (Peeche jayein)</span>";
      upRow.onclick = () => {
        const parts = sub.split("/");
        parts.pop();
        if ($("ghPathFilter")) $("ghPathFilter").value = parts.join("/");
        loadRepoTree();
      };
      listEl.append(upRow);
    }
    arr.sort((a, b) => (b.type === "dir") - (a.type === "dir") || a.name.localeCompare(b.name));
    for (const item of arr) {
      const row = document.createElement("div");
      row.className = "item-row";
      const label = document.createElement("span");
      label.textContent = (item.type === "dir" ? "📁 " : "📄 ") + item.name;
      label.style.cursor = "pointer";
      label.onclick = () => item.type === "dir"
        ? ($("ghPathFilter") && ($("ghPathFilter").value = item.path), loadRepoTree())
        : openFileViewer(item.path);
      const delBtn = document.createElement("button");
      delBtn.className = "sm danger";
      delBtn.textContent = "🗑️";
      delBtn.onclick = () => deleteGitHubFile(item.path, item.sha);
      row.append(label, delBtn);
      listEl.append(row);
    }
  } catch (e) {
    listEl.innerHTML = '<div class="item-row"><span>Folder khaali hai ya repo nahi mili.</span></div>';
  }
}

async function readGitHubFile(rawPath) {
  const r = activeRepo();
  if (!r) throw new Error("Koi active GitHub repo select nahi hai.");
  const path = sanitizeRepoPath(rawPath);
  if (!path) throw new Error("Invalid file path: " + rawPath);
  const data = await ghApi("/repos/" + r + "/contents/" + encodeURI(path) + "?ref=" + encodeURIComponent(currentBranch));
  if (!data || !data.content) throw new Error("File content nahi mila: " + path);
  const bin = atob(String(data.content).replace(/\s/g, ""));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { text: new TextDecoder().decode(bytes), sha: data.sha, path: data.path };
}

async function openFileViewer(path) {
  const f = await readGitHubFile(path);
  editingFileSha = f.sha;
  if ($("ghViewingName")) {
    $("ghViewingName").textContent = "📄 " + f.path;
    $("ghViewingName").dataset.path = f.path;
  }
  if ($("ghFileContent")) $("ghFileContent").value = f.text;
  if ($("ghFileViewer")) $("ghFileViewer").hidden = false;
}

async function deleteGitHubFile(path, sha) {
  if (!confirm("Pakka delete karein: " + path + "?")) return;
  const r = activeRepo();
  await ghApi("/repos/" + r + "/contents/" + encodeURI(path), {
    method: "DELETE",
    body: JSON.stringify({ message: "Delete " + path, sha, branch: currentBranch })
  });
  say("🗑️ File delete ho gayi: " + path);
  await loadRepoTree();
}

async function uploadBinaryAssets() {
  const r = activeRepo();
  const files = $("ghAssetFile")?.files;
  if (!r || !files?.length) return alert("Pehle repo aur file chunein.");
  const folder = sanitizeRepoPath($("ghAssetFolder")?.value || "assets");
  for (const file of files) {
    const cleanFile = sanitizeRepoPath(file.name);
    if (!cleanFile) continue;
    const path = (folder ? folder + "/" : "") + cleanFile;
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    const b64 = btoa(bin);
    const old = await ghApi("/repos/" + r + "/contents/" + encodeURI(path) + "?ref=" + encodeURIComponent(currentBranch)).catch(() => null);
    await ghApi("/repos/" + r + "/contents/" + encodeURI(path), {
      method: "PUT",
      body: JSON.stringify({ message: "Upload asset: " + path, content: b64, sha: old?.sha, branch: currentBranch })
    });
    say("✅ Asset upload ho gaya: " + path);
  }
  if ($("ghAssetFile")) $("ghAssetFile").value = "";
  await loadRepoTree();
}

async function loadCommitHistory() {
  const r = activeRepo();
  if (!r) return;
  const commits = await ghApi("/repos/" + r + "/commits?sha=" + encodeURIComponent(currentBranch) + "&per_page=15");
  const listEl = $("ghCommitList");
  if (!listEl) return;
  listEl.innerHTML = "";
  for (const c of commits) {
    const row = document.createElement("div");
    row.className = "item-row";
    const span = document.createElement("span");
    const dt = new Date(c.commit.author.date).toLocaleString();
    span.textContent = c.sha.slice(0, 7) + " — " + c.commit.message + " (" + dt + ")";
    const btn = document.createElement("button");
    btn.className = "sm";
    btn.textContent = "⏪ Restore";
    btn.onclick = () => rollbackToCommit(c.sha);
    row.append(span, btn);
    listEl.append(row);
  }
}

async function rollbackToCommit(commitSha) {
  const r = activeRepo();
  const commit = await ghApi("/repos/" + r + "/git/commits/" + commitSha);
  const newCommit = await ghApi("/repos/" + r + "/git/commits", {
    method: "POST",
    body: JSON.stringify({ message: "Rollback to " + commitSha.slice(0, 7), tree: commit.tree.sha, parents: [commitSha] })
  });
  await ghApi("/repos/" + r + "/git/refs/heads/" + encodeURIComponent(currentBranch), {
    method: "PATCH",
    body: JSON.stringify({ sha: newCommit.sha, force: true })
  });
  say("⏪ Repo ko purane commit (" + commitSha.slice(0, 7) + ") par wapas kar diya gaya!");
  await loadRepoTree();
}

async function loadIssues() {
  const r = activeRepo();
  if (!r) return;
  const issues = await ghApi("/repos/" + r + "/issues?state=open");
  const listEl = $("ghIssueList");
  if (!listEl) return;
  listEl.innerHTML = "";
  if (!issues.length) {
    listEl.innerHTML = '<div class="item-row"><span>Koi open issue nahi hai.</span></div>';
    return;
  }
  for (const is of issues) {
    const row = document.createElement("div");
    row.className = "item-row";
    const span = document.createElement("span");
    span.textContent = "#" + is.number + " " + is.title;
    const solveBtn = document.createElement("button");
    solveBtn.className = "sm main";
    solveBtn.textContent = "🤖 Solve";
    solveBtn.onclick = () => {
      if ($("task")) $("task").value = "GitHub Issue #" + is.number + " solve karo: " + is.title + (is.body ? "\nDetails: " + is.body : "");
      if (typeof tabs !== "undefined" && tabs[1]) tabs[1].click();
    };
    const closeBtn = document.createElement("button");
    closeBtn.className = "sm";
    closeBtn.textContent = "✓";
    closeBtn.onclick = async () => {
      await ghApi("/repos/" + r + "/issues/" + is.number, { method: "PATCH", body: JSON.stringify({ state: "closed" }) });
      loadIssues();
    };
    row.append(span, solveBtn, closeBtn);
    listEl.append(row);
  }
}

async function pushFilesToGitHub(fileList) {
  const repo = activeRepo();
  const token = ($("token")?.value || "").trim();
  if (!repo || !token) {
    say("⚠️ GitHub par save karne ke liye Settings mein Repo aur Token dalein.");
    return false;
  }
  if (!Array.isArray(fileList) || !fileList.length) {
    say("⚠️ GitHub par bhejne ke liye koi valid file nahi mili.");
    return false;
  }
  const savedPaths = [];
  for (const item of fileList) {
    const cleanPath = sanitizeRepoPath(item?.path || "");
    if (!cleanPath || typeof item?.content !== "string" || !item.content.trim()) {
      say("⚠️ Invalid ya khaali file skip ki gayi: " + (item?.path || "unknown"));
      continue;
    }
    const url = "https://api.github.com/repos/" + repo + "/contents/" + encodeURI(cleanPath);
    let headers;
    try {
      headers = ghHeaders();
    } catch (e) {
      say("❌ " + e.message);
      return false;
    }
    say("🚀 GitHub [" + repo + " (" + currentBranch + ")] par bhej raha hoon: " + cleanPath);

    let sha;
    try {
      const old = await fetch(url + "?ref=" + encodeURIComponent(currentBranch), { headers, cache: "no-store" });
      if (old.ok) {
        const oldJson = await old.json().catch(() => null);
        sha = oldJson?.sha;
      }
    } catch (e) {
      say("⚠️ Purani file check mein network error (" + cleanPath + "): " + e.message);
    }

    let b64;
    try {
      b64 = btoa(Array.from(new TextEncoder().encode(item.content), b => String.fromCharCode(b)).join(""));
    } catch (e) {
      say("❌ Encoding error (" + cleanPath + "): " + e.message);
      continue;
    }

    try {
      const r = await fetch(url, {
        method: "PUT",
        headers,
        body: JSON.stringify({
          message: "Mantrimandal: " + cleanPath,
          content: b64,
          sha,
          branch: currentBranch
        })
      });
      if (r.ok) {
        savedPaths.push(cleanPath);
        say("✅ Saved: " + cleanPath);
      } else {
        const errData = await r.json().catch(() => ({}));
        say("❌ GitHub fail (" + cleanPath + "): " + (errData.message || r.status));
      }
    } catch (e) {
      say("❌ GitHub upload network fail (" + cleanPath + "): " + e.message);
    }
  }
  if (savedPaths.length > 0) {
    window.__lastPushedFiles = [...savedPaths];
    await loadRepoTree().catch(() => {});
    return true;
  }
  window.__lastPushedFiles = [];
  say("⚠️ Koi bhi file GitHub par save nahi ho saki.");
  return false;
}
