const statusEl = document.getElementById("pattern-view-status");
const contentEl = document.getElementById("pattern-view-content");

const modal = document.getElementById("pattern-modal");
const patternForm = document.getElementById("pattern-form");
const closeModalBtn = document.getElementById("close-modal-btn");
const cancelModalBtn = document.getElementById("cancel-modal-btn");

let currentPattern = null;
let currentUser = null;

// Extract storage file path from its public URL
function getStoragePathFromUrl(publicUrl) {
    if (!publicUrl) return null;
    const marker = "/pattern-files/";
    const idx = publicUrl.indexOf(marker);
    if (idx === -1) return null;
    return decodeURIComponent(publicUrl.slice(idx + marker.length));
}

// Delete a file from Supabase Storage
async function deleteStorageFile(publicUrl) {
    const path = getStoragePathFromUrl(publicUrl);
    if (!path) return;
    await window.db.storage.from("pattern-files").remove([path]);
}

// Upload a file to Supabase Storage
async function uploadPatternFile(file, userId, folder) {
    const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const filePath = `${userId}/${folder}/${Date.now()}_${cleanName}`;

    const { error } = await window.db.storage
        .from("pattern-files")
        .upload(filePath, file, { upsert: true });

    if (error) throw error;

    const { data } = window.db.storage
        .from("pattern-files")
        .getPublicUrl(filePath);

    return data.publicUrl;
}

// Two-click confirmation helper (works in all browsers & VS Code Live Preview)
function requireSecondClick(btn, confirmText, defaultText) {
    if (btn.dataset.confirmed === "true") {
        btn.dataset.confirmed = "false";
        return true;
    }
    btn.dataset.confirmed = "true";
    btn.textContent = confirmText;
    setTimeout(() => {
        if (btn.dataset.confirmed === "true") {
            btn.dataset.confirmed = "false";
            btn.textContent = defaultText;
        }
    }, 4000);
    return false;
}

async function loadSinglePattern() {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");

    if (!id) {
        statusEl.textContent = "No pattern selected.";
        return;
    }

    const { data: { session } } = await window.db.auth.getSession();
    currentUser = session?.user || null;
    if (!currentUser) {
        statusEl.innerHTML = `Please <a href="login.html">sign in</a> to view this pattern.`;
        return;
    }

    const { data: pattern, error } = await window.db
        .from("patterns")
        .select("*")
        .eq("id", Number(id))
        .single();

    if (error || !pattern) {
        statusEl.textContent = "Pattern not found.";
        return;
    }

    currentPattern = pattern;
    document.title = `${pattern.patternName || "Pattern"} | The Knitty Kitty`;
    statusEl.style.display = "none";
    contentEl.classList.remove("hidden");

    const galleryHtml = pattern.photoUrl
        ? `<div class="pattern-gallery">
               <div class="gallery-slot">
                   <img src="${escapeHtml(pattern.photoUrl)}" alt="${escapeHtml(pattern.patternName || "Pattern")}" class="gallery-slot-img">
                   <button id="remove-photo-btn" class="remove-file-btn">Remove Photo</button>
               </div>
           </div>`
        : "";

    contentEl.innerHTML = `
        ${galleryHtml}

        <div class="pattern-view-grid">
            <div class="pattern-view-left">
                <h1>${escapeHtml(pattern.patternName || "Title")}</h1>
                <ul class="pattern-specs">
                    <li>Category: ${escapeHtml(pattern.category || "—")}</li>
                    <li>Needle/Hook Size: ${escapeHtml(pattern.toolNeeded || "—")}</li>
                    <li>Yarn Weight: ${escapeHtml(pattern.yarnUsed || "—")}</li>
                    <li>Yardage/Meterage: ${escapeHtml(pattern.yarnAmountNeeded || "—")}</li>
                </ul>
            </div>

            <div class="pattern-view-middle">
                <p class="description-heading">Description:</p>
                <p class="description-body">${escapeHtml(pattern.description || "No description added yet.")}</p>
            </div>

            <div class="pattern-view-right">
                <button id="start-project-btn" class="start-project-btn">Start Project</button>
                <div class="view-manage-actions">
                    <button id="edit-pattern-btn" class="btn-secondary">Edit Pattern</button>
                    <button id="delete-pattern-btn" class="btn-danger">Delete Pattern</button>
                </div>
                <p id="action-msg" class="auth-message"></p>
                ${pattern.pdfUrl ? `<a href="${escapeHtml(pattern.pdfUrl)}" target="_blank" rel="noopener" class="pdf-link-btn">Open / Download PDF ↗</a>` : ""}
            </div>
        </div>

        ${pattern.pdfUrl ? `
            <section class="pattern-pdf-section">
                <div class="pdf-section-header">
                    <h2>Pattern PDF</h2>
                    <button id="remove-pdf-btn" class="remove-file-btn">Remove PDF</button>
                </div>
                <iframe src="${escapeHtml(pattern.pdfUrl)}" class="pattern-pdf-viewer" title="Pattern PDF"></iframe>
            </section>
        ` : ""}
    `;

    wireUpViewActions();
}

function wireUpViewActions() {
    const msgEl = document.getElementById("action-msg");

    // 1. Start Project
    document.getElementById("start-project-btn").addEventListener("click", async (e) => {
        const btn = e.target;
        btn.disabled = true;
        btn.textContent = "Starting...";

        const { error: projError } = await window.db.from("projects").insert([{
            projectName: currentPattern.patternName,
            projectType: currentPattern.patternType,
            projectTool: currentPattern.toolNeeded,
            projectYarn: currentPattern.yarnUsed,
            projectSkeins: currentPattern.yarnAmountNeeded,
            projectCategory: currentPattern.category,
        }]);

        if (projError) {
            msgEl.style.color = "#d93025";
            msgEl.textContent = "Error: " + projError.message;
            btn.disabled = false;
            btn.textContent = "Start Project";
        } else {
            msgEl.style.color = "#2e7d32";
            msgEl.textContent = "Project created! Redirecting...";
            setTimeout(() => {
                window.location.href = "projects.html";
            }, 800);
        }
    });

    // 2. Edit Pattern (open modal)
    document.getElementById("edit-pattern-btn").addEventListener("click", openEditModal);

    // 3. Delete Entire Pattern
    document.getElementById("delete-pattern-btn").addEventListener("click", async (e) => {
        const btn = e.target;
        if (!requireSecondClick(btn, "Confirm Delete?", "Delete Pattern")) return;

        btn.disabled = true;
        btn.textContent = "Deleting...";

        if (currentPattern.photoUrl) await deleteStorageFile(currentPattern.photoUrl);
        if (currentPattern.pdfUrl) await deleteStorageFile(currentPattern.pdfUrl);

        const { error } = await window.db
            .from("patterns")
            .delete()
            .eq("id", currentPattern.id);

        if (error) {
            msgEl.style.color = "#d93025";
            msgEl.textContent = "Could not delete: " + error.message;
            btn.disabled = false;
            btn.textContent = "Delete Pattern";
        } else {
            window.location.href = "patterns.html";
        }
    });

    // 4. Remove Photo
    const removePhotoBtn = document.getElementById("remove-photo-btn");
    if (removePhotoBtn) {
        removePhotoBtn.addEventListener("click", async () => {
            if (!requireSecondClick(removePhotoBtn, "Confirm Remove?", "Remove Photo")) return;
            removePhotoBtn.disabled = true;
            removePhotoBtn.textContent = "Removing...";

            await deleteStorageFile(currentPattern.photoUrl);
            const { error } = await window.db
                .from("patterns")
                .update({ photoUrl: null })
                .eq("id", currentPattern.id);

            if (!error) await loadSinglePattern();
        });
    }

    // 5. Remove PDF
    const removePdfBtn = document.getElementById("remove-pdf-btn");
    if (removePdfBtn) {
        removePdfBtn.addEventListener("click", async () => {
            if (!requireSecondClick(removePdfBtn, "Confirm Remove?", "Remove PDF")) return;
            removePdfBtn.disabled = true;
            removePdfBtn.textContent = "Removing...";

            await deleteStorageFile(currentPattern.pdfUrl);
            const { error } = await window.db
                .from("patterns")
                .update({ pdfUrl: null })
                .eq("id", currentPattern.id);

            if (!error) await loadSinglePattern();
        });
    }
}

// Modal Controls
function openEditModal() {
    patternForm.reset();
    document.getElementById("form-error").textContent = "";

    document.getElementById("patternName").value = currentPattern.patternName || "";
    document.getElementById("patternType").value = currentPattern.patternType || "Knitting";
    document.getElementById("difficulty").value = currentPattern.difficulty || "";
    document.getElementById("category").value = currentPattern.category || "";
    document.getElementById("yarnUsed").value = currentPattern.yarnUsed || "";
    document.getElementById("yarnAmountNeeded").value = currentPattern.yarnAmountNeeded || "";
    document.getElementById("toolNeeded").value = currentPattern.toolNeeded || "";
    document.getElementById("description").value = currentPattern.description || "";

    modal.classList.remove("hidden");
}

function closeModal() {
    modal.classList.add("hidden");
}

closeModalBtn.addEventListener("click", closeModal);
cancelModalBtn.addEventListener("click", closeModal);
modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
});

// Save Edits
patternForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const formError = document.getElementById("form-error");
    const submitBtn = patternForm.querySelector('button[type="submit"]');
    formError.textContent = "";

    submitBtn.disabled = true;
    submitBtn.textContent = "Saving...";

    try {
        const photoFile = document.getElementById("patternPhoto").files[0];
        const pdfFile = document.getElementById("patternPdf").files[0];

        let photoUrl = currentPattern.photoUrl || null;
        let pdfUrl = currentPattern.pdfUrl || null;

        if (photoFile) {
            if (photoUrl) await deleteStorageFile(photoUrl);
            photoUrl = await uploadPatternFile(photoFile, currentUser.id, "photos");
        }
        if (pdfFile) {
            if (pdfUrl) await deleteStorageFile(pdfUrl);
            pdfUrl = await uploadPatternFile(pdfFile, currentUser.id, "pdfs");
        }

        const payload = {
            patternName: document.getElementById("patternName").value.trim(),
            patternType: document.getElementById("patternType").value || null,
            difficulty: document.getElementById("difficulty").value || null,
            category: document.getElementById("category").value.trim() || null,
            yarnUsed: document.getElementById("yarnUsed").value.trim() || null,
            yarnAmountNeeded: document.getElementById("yarnAmountNeeded").value.trim() || null,
            toolNeeded: document.getElementById("toolNeeded").value.trim() || null,
            description: document.getElementById("description").value.trim() || null,
            photoUrl,
            pdfUrl,
        };

        const { error } = await window.db
            .from("patterns")
            .update(payload)
            .eq("id", currentPattern.id);

        if (error) throw error;

        closeModal();
        await loadSinglePattern();
    } catch (err) {
        formError.textContent = "Could not save: " + err.message;
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Save Changes";
    }
});

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

if (window.db) {
    loadSinglePattern();
} else {
    window.addEventListener("supabaseReady", loadSinglePattern);
}