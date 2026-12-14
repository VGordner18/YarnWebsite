let allPatterns = [];
let activeTypeFilter = "all";

const grid = document.getElementById("patterns-grid");
const statusEl = document.getElementById("patterns-status");
const sortButtons = document.querySelectorAll(".sort-btn");

const modal = document.getElementById("pattern-modal");
const modalTitle = document.getElementById("modal-title");
const patternForm = document.getElementById("pattern-form");
const openModalBtn = document.getElementById("open-modal-btn");
const closeModalBtn = document.getElementById("close-modal-btn");
const cancelModalBtn = document.getElementById("cancel-modal-btn");

async function initPatternsPage() {
    const { data: { session } } = await window.db.auth.getSession();
    if (!session?.user) {
        statusEl.style.display = "block";
        statusEl.innerHTML = `Please <a href="login.html">sign in</a> to view and save your patterns.`;
        openModalBtn.style.display = "none";
        return;
    }
    await loadPatterns();
}

if (window.db) {
    initPatternsPage();
} else {
    window.addEventListener("supabaseReady", initPatternsPage);
}

async function loadPatterns() {
    statusEl.style.display = "block";
    statusEl.textContent = "Loading patterns...";

    const { data, error } = await window.db
        .from("patterns")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        statusEl.textContent = "Error loading patterns: " + error.message;
        return;
    }

    allPatterns = data || [];
    renderPatterns();
}

function renderPatterns() {
    const filtered = allPatterns.filter((p) => {
        return activeTypeFilter === "all" || p.patternType === activeTypeFilter;
    });

    grid.innerHTML = "";

    if (filtered.length === 0) {
        statusEl.style.display = "block";
        statusEl.textContent =
            allPatterns.length === 0
                ? "No patterns saved yet. Click '+ Add Pattern' to add your first one!"
                : "No patterns found for this filter.";
        return;
    }

    statusEl.style.display = "none";

    filtered.forEach((pattern) => {
        const item = document.createElement("article");
        item.className = "pattern-item";

const thumbHtml = pattern.photoUrl
            ? `<a href="pattern-view.html?id=${pattern.id}" class="pattern-square-link">
                   <img src="${escapeHtml(pattern.photoUrl)}" alt="${escapeHtml(pattern.patternName || "Pattern")}" class="pattern-square-img">
               </a>`
            : "";

        item.innerHTML = `
            ${thumbHtml}
            <div class="pattern-item-info">
                <h3>
                    <a href="pattern-view.html?id=${pattern.id}" class="pattern-title-link">
                        ${escapeHtml(pattern.patternName || "Untitled Pattern")}
                    </a>
                </h3>
                <ul class="pattern-specs">
                    <li>Category: ${escapeHtml(pattern.category || "—")}</li>
                    <li>Needle/Hook Size: ${escapeHtml(pattern.toolNeeded || "—")}</li>
                    <li>Yarn Weight: ${escapeHtml(pattern.yarnUsed || "—")}</li>
                    <li>Yardage/Meterage: ${escapeHtml(pattern.yarnAmountNeeded || "—")}</li>
                </ul>
                <div class="item-actions">
                    <button class="edit-btn" data-id="${pattern.id}">Edit</button>
                    <button class="delete-btn" data-id="${pattern.id}">Delete</button>
                </div>
            </div>
        `;

        grid.appendChild(item);
    });
}

// Sort By buttons (Knit / Crochet / Both)
sortButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
        sortButtons.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        activeTypeFilter = btn.dataset.type;
        renderPatterns();
    });
});

// Upload helper for Supabase Storage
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

// Save (Add or Edit) Pattern
patternForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const formError = document.getElementById("form-error");
    const submitBtn = patternForm.querySelector('button[type="submit"]');
    formError.textContent = "";

    if (!window.db) {
        formError.textContent = "Database is still loading. Try again in a second.";
        return;
    }

    const { data: { session } } = await window.db.auth.getSession();
    const user = session?.user;
    if (!user) {
        formError.textContent = "Please sign in to save patterns.";
        return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Saving...";

    try {
        const id = document.getElementById("pattern-id").value;
        const existing = id ? allPatterns.find((p) => p.id === Number(id)) : null;

        const photoFile = document.getElementById("patternPhoto").files[0];
        const pdfFile = document.getElementById("patternPdf").files[0];

        let photoUrl = existing?.photoUrl || null;
        let pdfUrl = existing?.pdfUrl || null;

        if (photoFile) photoUrl = await uploadPatternFile(photoFile, user.id, "photos");
        if (pdfFile) pdfUrl = await uploadPatternFile(pdfFile, user.id, "pdfs");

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

        let error;
        if (id) {
            ({ error } = await window.db.from("patterns").update(payload).eq("id", Number(id)));
        } else {
            ({ error } = await window.db.from("patterns").insert([payload]));
        }

        if (error) throw error;

        closeModal();
        await loadPatterns();
    } catch (err) {
        formError.textContent = "Could not save: " + err.message;
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Save Pattern";
    }
});

// Edit & Delete Card Actions
grid.addEventListener("click", async (e) => {
    const id = e.target.dataset.id;
    if (!id) return;
    const numericId = Number(id);

    if (e.target.classList.contains("edit-btn")) {
        const pattern = allPatterns.find((p) => p.id === numericId);
        if (pattern) openModal(pattern);
    }

    if (e.target.classList.contains("delete-btn")) {
        const { error } = await window.db.from("patterns").delete().eq("id", numericId);
        if (!error) await loadPatterns();
    }
});

// Modal Controls
function openModal(pattern = null) {
    patternForm.reset();
    document.getElementById("form-error").textContent = "";
    document.getElementById("pattern-id").value = pattern ? pattern.id : "";
    modalTitle.textContent = pattern ? "Edit Pattern" : "Add New Pattern";

    if (pattern) {
        document.getElementById("patternName").value = pattern.patternName || "";
        document.getElementById("patternType").value = pattern.patternType || "Knitting";
        document.getElementById("difficulty").value = pattern.difficulty || "";
        document.getElementById("category").value = pattern.category || "";
        document.getElementById("yarnUsed").value = pattern.yarnUsed || "";
        document.getElementById("yarnAmountNeeded").value = pattern.yarnAmountNeeded || "";
        document.getElementById("toolNeeded").value = pattern.toolNeeded || "";
        document.getElementById("description").value = pattern.description || "";
    }

    modal.classList.remove("hidden");
}

function closeModal() {
    modal.classList.add("hidden");
}

openModalBtn.addEventListener("click", () => openModal());
closeModalBtn.addEventListener("click", closeModal);
cancelModalBtn.addEventListener("click", closeModal);
modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
});

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}