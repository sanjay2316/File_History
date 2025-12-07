const form = document.getElementById('uploadForm');
const fileInput = document.getElementById('fileInput');
const status = document.getElementById('status');
const listDiv = document.getElementById('list');

async function fetchFiles() {
  const res = await fetch('/api/files');
  const files = await res.json();
  renderList(files);
}

function renderList(files){
  if (!files || files.length === 0) {
    listDiv.innerHTML = '<p>No uploads yet.</p>';
    return;
  }
  const rows = files.map(f => {
    const date = new Date(f.uploadedAt).toLocaleString();
    return `<tr>
      <td>${f.originalName}</td>
      <td class="small">${(f.size/1024).toFixed(1)} KB</td>
      <td class="small">${f.mimeType || '-'}</td>
      <td class="small">${date}</td>
      <td>
        <a href="/api/files/${f._id}/download" target="_blank">Download</a>
        &nbsp;|&nbsp;
        <button data-id="${f._id}">Delete</button>
      </td>
    </tr>`;
  }).join('');
  listDiv.innerHTML = `<table>
    <thead><tr><th>Name</th><th>Size</th><th>Type</th><th>Uploaded</th><th>Actions</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`;

  // attach delete handlers
  document.querySelectorAll('button[data-id]').forEach(btn=>{
    btn.onclick = async () => {
      if(!confirm('Delete this file?')) return;
      const id = btn.dataset.id;
      const r = await fetch('/api/files/' + id, { method: 'DELETE' });
      const j = await r.json();
      if (j.success) fetchFiles();
      else alert('Delete failed');
    };
  });
}

form.onsubmit = async e => {
  e.preventDefault();
  if (!fileInput.files.length) return;
  const fd = new FormData();
  fd.append('file', fileInput.files[0]);

  status.textContent = 'Uploading...';
  const res = await fetch('/api/upload', { method: 'POST', body: fd });
  const j = await res.json();
  if (j.success) {
    status.textContent = 'Upload successful';
    fileInput.value = '';
    fetchFiles();
  } else {
    status.textContent = 'Upload failed';
    console.error(j);
  }
  setTimeout(()=> status.textContent = '', 2500);
};

// initial fetch
fetchFiles();
