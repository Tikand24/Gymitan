import {
	buildShareUrl,
	clearShareCodeFromLocation,
	decodeRoutines,
	encodeRoutines,
	type ImportedRoutineDraft,
} from './routine-share';
import { store } from './store';

function $(id: string): HTMLElement {
	const el = document.getElementById(id);
	if (!el) throw new Error(`Elemento #${id} no encontrado`);
	return el;
}

async function copyText(text: string): Promise<void> {
	try {
		await navigator.clipboard.writeText(text);
	} catch {
		const ta = document.createElement('textarea');
		ta.value = text;
		ta.style.position = 'fixed';
		ta.style.opacity = '0';
		document.body.appendChild(ta);
		ta.select();
		document.execCommand('copy');
		ta.remove();
	}
}

export interface RoutineShareModalController {
	openShare(): void;
	openImport(prefillCode?: string): void;
	close(): void;
}

export function createRoutineShareModal(): RoutineShareModalController {
	const dialog = $('routine-share-modal') as HTMLDialogElement;
	const closeBtn = $('rsm-close');
	const tabShare = $('rsm-tab-share') as HTMLButtonElement;
	const tabImport = $('rsm-tab-import') as HTMLButtonElement;
	const viewShare = $('rsm-view-share');
	const viewImport = $('rsm-view-import');

	// Controles de compartir
	const selectAllBtn = $('rsm-select-all') as HTMLButtonElement;
	const checklist = $('rsm-routine-checklist');
	const codeOutput = $('rsm-code-output') as HTMLTextAreaElement;
	const copyCodeBtn = $('rsm-copy-code') as HTMLButtonElement;
	const copyLinkBtn = $('rsm-copy-link') as HTMLButtonElement;
	const shareFeedback = $('rsm-share-feedback');

	// Controles de importar
	const importInput = $('rsm-import-input') as HTMLTextAreaElement;
	const importPreview = $('rsm-import-preview');
	const importPreviewTitle = $('rsm-import-preview-title');
	const importPreviewList = $('rsm-import-preview-list');
	const importError = $('rsm-import-error');
	const importConfirmBtn = $('rsm-import-confirm') as HTMLButtonElement;

	let selectedIds = new Set<string>();
	let parsedDrafts: ImportedRoutineDraft[] | null = null;
	let feedbackTimer: number | null = null;

	function setMode(mode: 'share' | 'import'): void {
		const isShare = mode === 'share';
		tabShare.dataset.active = String(isShare);
		tabShare.setAttribute('aria-selected', String(isShare));
		tabImport.dataset.active = String(!isShare);
		tabImport.setAttribute('aria-selected', String(!isShare));

		viewShare.classList.toggle('hidden', !isShare);
		viewImport.classList.toggle('hidden', isShare);

		if (isShare) {
			renderShareChecklist();
		} else {
			evaluateImportInput();
		}
	}

	function showShareFeedback(message: string): void {
		shareFeedback.textContent = message;
		shareFeedback.classList.remove('hidden');
		if (feedbackTimer !== null) window.clearTimeout(feedbackTimer);
		feedbackTimer = window.setTimeout(() => {
			shareFeedback.classList.add('hidden');
			feedbackTimer = null;
		}, 2200);
	}

	function updateGeneratedCode(): void {
		const { routines } = store.get();
		const chosen = routines.filter((r) => selectedIds.has(r.id));
		const allSelected = routines.length > 0 && chosen.length === routines.length;
		selectAllBtn.textContent = allSelected ? 'Deseleccionar' : 'Seleccionar todas';

		if (chosen.length === 0) {
			codeOutput.value = '';
			copyCodeBtn.disabled = true;
			copyLinkBtn.disabled = true;
			return;
		}

		codeOutput.value = encodeRoutines(chosen);
		copyCodeBtn.disabled = false;
		copyLinkBtn.disabled = false;
	}

	function renderShareChecklist(): void {
		const { routines, activeRoutineId } = store.get();

		// Mantener selección válida; si quedó vacía, preseleccionar la rutina activa
		selectedIds = new Set([...selectedIds].filter((id) => routines.some((r) => r.id === id)));
		if (selectedIds.size === 0 && activeRoutineId) {
			selectedIds.add(activeRoutineId);
		}

		checklist.replaceChildren(
			...routines.map((r) => {
				const li = document.createElement('li');
				const label = document.createElement('label');
				label.className =
					'flex cursor-pointer items-center justify-between gap-2 rounded border border-white/10 bg-surface-container-lowest/70 px-2.5 py-2 transition-colors hover:border-white/25';

				const left = document.createElement('span');
				left.className = 'flex min-w-0 items-center gap-2';

				const checkbox = document.createElement('input');
				checkbox.type = 'checkbox';
				checkbox.value = r.id;
				checkbox.checked = selectedIds.has(r.id);
				checkbox.className = 'h-4 w-4 shrink-0 cursor-pointer accent-primary';
				checkbox.addEventListener('change', () => {
					if (checkbox.checked) {
						selectedIds.add(r.id);
					} else {
						selectedIds.delete(r.id);
					}
					updateGeneratedCode();
				});

				const name = document.createElement('span');
				name.className = 'truncate text-xs font-bold text-on-surface';
				name.textContent = r.name;

				left.append(checkbox, name);

				const count = document.createElement('span');
				count.className =
					'shrink-0 font-mono text-[0.625rem] tracking-widest text-on-surface-variant uppercase';
				count.textContent = `${r.exercises.length} ${r.exercises.length === 1 ? 'ej.' : 'ejs.'}`;

				label.append(left, count);
				li.append(label);
				return li;
			}),
		);

		updateGeneratedCode();
	}

	function evaluateImportInput(): void {
		const raw = importInput.value.trim();
		if (!raw) {
			parsedDrafts = null;
			importPreview.classList.add('hidden');
			importError.classList.add('hidden');
			importConfirmBtn.disabled = true;
			importConfirmBtn.textContent = 'Importar rutinas';
			return;
		}

		const decoded = decodeRoutines(raw);
		if (!decoded) {
			parsedDrafts = null;
			importPreview.classList.add('hidden');
			importError.classList.remove('hidden');
			importConfirmBtn.disabled = true;
			importConfirmBtn.textContent = 'Importar rutinas';
			return;
		}

		parsedDrafts = decoded;
		importError.classList.add('hidden');
		importPreview.classList.remove('hidden');
		importPreviewTitle.textContent =
			decoded.length === 1
				? '1 rutina lista para importar'
				: `${decoded.length} rutinas listas para importar`;

		importPreviewList.replaceChildren(
			...decoded.map((draft) => {
				const li = document.createElement('li');
				li.className = 'flex items-center justify-between gap-2';

				const title = document.createElement('span');
				title.className = 'truncate font-bold text-on-surface';
				title.textContent = `• ${draft.name}`;

				const meta = document.createElement('span');
				meta.className =
					'shrink-0 font-mono text-[0.625rem] tracking-widest text-on-surface-variant uppercase';
				meta.textContent = `${draft.exercises.length} ${draft.exercises.length === 1 ? 'ejercicio' : 'ejercicios'}`;

				li.append(title, meta);
				return li;
			}),
		);

		importConfirmBtn.disabled = false;
		importConfirmBtn.textContent =
			decoded.length === 1 ? 'Importar 1 rutina' : `Importar ${decoded.length} rutinas`;
	}

	// Eventos
	closeBtn.addEventListener('click', () => {
		if (dialog.open) dialog.close();
	});

	if (!('closedBy' in HTMLDialogElement.prototype)) {
		dialog.addEventListener('click', (event) => {
			if (event.target !== dialog) return;
			const rect = dialog.getBoundingClientRect();
			const isInside =
				rect.top <= event.clientY &&
				event.clientY <= rect.top + rect.height &&
				rect.left <= event.clientX &&
				event.clientX <= rect.left + rect.width;
			if (!isInside && dialog.open) dialog.close();
		});
	}

	dialog.addEventListener('close', () => {
		clearShareCodeFromLocation();
	});

	tabShare.addEventListener('click', () => setMode('share'));
	tabImport.addEventListener('click', () => setMode('import'));

	selectAllBtn.addEventListener('click', () => {
		const { routines } = store.get();
		if (selectedIds.size === routines.length) {
			selectedIds.clear();
		} else {
			selectedIds = new Set(routines.map((r) => r.id));
		}
		renderShareChecklist();
	});

	copyCodeBtn.addEventListener('click', async () => {
		if (!codeOutput.value) return;
		await copyText(codeOutput.value);
		showShareFeedback('✓ Código copiado al portapapeles');
	});

	copyLinkBtn.addEventListener('click', async () => {
		if (!codeOutput.value) return;
		await copyText(buildShareUrl(codeOutput.value));
		showShareFeedback('✓ Enlace copiado al portapapeles');
	});

	importInput.addEventListener('input', evaluateImportInput);

	importConfirmBtn.addEventListener('click', () => {
		if (!parsedDrafts || parsedDrafts.length === 0) return;
		store.importRoutines(parsedDrafts);
		importInput.value = '';
		parsedDrafts = null;
		clearShareCodeFromLocation();
		if (dialog.open) dialog.close();
		store.set({ routineOpen: true });
	});

	return {
		openShare() {
			selectedIds = new Set([store.getActiveRoutine().id]);
			shareFeedback.classList.add('hidden');
			setMode('share');
			if (!dialog.open) dialog.showModal();
		},

		openImport(prefillCode?: string) {
			importInput.value = prefillCode ?? '';
			setMode('import');
			if (!dialog.open) dialog.showModal();
			if (!prefillCode) {
				importInput.focus();
			}
		},

		close() {
			if (dialog.open) dialog.close();
		},
	};
}
