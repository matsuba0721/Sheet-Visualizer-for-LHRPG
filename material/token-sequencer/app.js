(function () {
	"use strict";

	const MAX_COUNT = 100;
	const imageInput = document.getElementById("image-file");
	const fileName = document.getElementById("file-name");
	const sequenceType = document.getElementById("sequence-type");
	const sequenceStart = document.getElementById("sequence-start");
	const sequenceCount = document.getElementById("sequence-count");
	const fontFamily = document.getElementById("font-family");
	const fontSize = document.getElementById("font-size");
	const fontColor = document.getElementById("font-color");
	const fontColorValue = document.getElementById("font-color-value");
	const positionX = document.getElementById("position-x");
	const positionY = document.getElementById("position-y");
	const fontBold = document.getElementById("font-bold");
	const previewCanvas = document.getElementById("preview-canvas");
	const previewContext = previewCanvas.getContext("2d");
	const previewEmpty = document.getElementById("preview-empty");
	const generateButton = document.getElementById("generate-button");
	const statusMessage = document.getElementById("status-message");
	const dimensions = document.getElementById("image-dimensions");
	const resultsGrid = document.getElementById("results-grid");
	const resultCount = document.getElementById("result-count");
	const uploadArea = document.querySelector(".upload-area");

	let sourceImage = null;
	let sourceUrl = null;
	let generationId = 0;
	let imageLoadId = 0;
	let resultUrls = [];

	function setStatus(message, isError) {
		statusMessage.textContent = message;
		statusMessage.classList.toggle("error", Boolean(isError));
	}

	function clearResults() {
		resultUrls.forEach((url) => URL.revokeObjectURL(url));
		resultUrls = [];
		resultsGrid.replaceChildren();
		resultCount.textContent = "";
	}

	function invalidateResults() {
		generationId += 1;
		clearResults();
		generateButton.disabled = !sourceImage;
	}

	function readSettings() {
		const count = Number(sequenceCount.value);
		const size = Number(fontSize.value);
		const x = Number(positionX.value);
		const y = Number(positionY.value);
		const start = sequenceStart.value.trim();
		const name = fileName.value.trim();

		if (!name) {
			throw new Error("保存名を入力してください。");
		}
		if (/[<>:"/\\|?*\u0000-\u001f]/.test(name) || /[. ]$/.test(name)) {
			throw new Error("保存名に使用できない文字、または末尾のドット・空白が含まれています。");
		}
		if (!Number.isInteger(count) || count < 1 || count > MAX_COUNT) {
			throw new Error("作成数は1〜100の整数で指定してください。");
		}
		if (!Number.isInteger(size) || size < 8 || size > 300) {
			throw new Error("文字サイズは8〜300pxの整数で指定してください。");
		}
		if (!Number.isFinite(x) || x < 0 || x > 100 || !Number.isFinite(y) || y < 0 || y > 100) {
			throw new Error("文字位置は0〜100%で指定してください。");
		}
		if (sequenceType.value === "alphabet" && !/^[a-z]+$/i.test(start)) {
			throw new Error("開始文字にはA〜Zのアルファベットを入力してください。");
		}
		if (sequenceType.value === "number" && !/^\d+$/.test(start)) {
			throw new Error("開始文字には0以上の数字を入力してください。");
		}

		return {
			name,
			count,
			size,
			x: x / 100,
			y: y / 100,
			start,
			type: sequenceType.value,
			family: fontFamily.value,
			color: fontColor.value,
			bold: fontBold.checked,
		};
	}

	function lettersToNumber(letters) {
		return letters.toUpperCase().split("").reduce((value, letter) => value * 26 + letter.charCodeAt(0) - 64, 0);
	}

	function numberToLetters(value) {
		let result = "";
		let current = value;
		while (current > 0) {
			current -= 1;
			result = String.fromCharCode(65 + (current % 26)) + result;
			current = Math.floor(current / 26);
		}
		return result;
	}

	function getLabel(settings, index) {
		if (settings.type === "alphabet") {
			return numberToLetters(lettersToNumber(settings.start) + index);
		}
		const number = String(Number(settings.start) + index);
		return number.padStart(settings.start.length, "0");
	}

	function drawImage(context, image, settings, label) {
		const x = image.naturalWidth * settings.x;
		const y = image.naturalHeight * settings.y;
		context.clearRect(0, 0, image.naturalWidth, image.naturalHeight);
		context.drawImage(image, 0, 0);
		context.font = `${settings.bold ? "700" : "400"} ${settings.size}px ${settings.family}`;
		context.fillStyle = settings.color;
		context.textAlign = "center";
		context.textBaseline = "middle";
		context.fillText(label, x, y);
	}

	function updatePreview() {
		if (!sourceImage) {
			return;
		}
		try {
			const settings = readSettings();
			drawImage(previewContext, sourceImage, settings, getLabel(settings, 0));
			setStatus("設定を変更した場合は「連番画像を作成」を押してください。", false);
		} catch (error) {
			setStatus(error.message, true);
		}
	}

	function loadImage(file) {
		if (!file) {
			return;
		}
		if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
			setStatus("PNG・JPEG・WebP画像を選択してください。", true);
			return;
		}

		const nextUrl = URL.createObjectURL(file);
		const image = new Image();
		const currentImageLoad = ++imageLoadId;
		image.onload = function () {
			if (currentImageLoad !== imageLoadId) {
				URL.revokeObjectURL(nextUrl);
				return;
			}
			if (sourceUrl) {
				URL.revokeObjectURL(sourceUrl);
			}
			sourceUrl = nextUrl;
			sourceImage = image;
			previewCanvas.width = image.naturalWidth;
			previewCanvas.height = image.naturalHeight;
			previewCanvas.hidden = false;
			previewEmpty.hidden = true;
			dimensions.textContent = `${image.naturalWidth} × ${image.naturalHeight}px`;
			generateButton.disabled = false;
			invalidateResults();
			updatePreview();
		};
		image.onerror = function () {
			URL.revokeObjectURL(nextUrl);
			if (currentImageLoad === imageLoadId) {
				setStatus("画像を読み込めませんでした。別の画像を選択してください。", true);
			}
		};
		image.src = nextUrl;
	}

	function createResultCard(label, name, blob) {
		const url = URL.createObjectURL(blob);
		resultUrls.push(url);

		const card = document.createElement("article");
		card.className = "result-card";
		const image = document.createElement("img");
		image.src = url;
		image.alt = `連番 ${label} のプレビュー`;
		const title = document.createElement("strong");
		title.textContent = label;
		const download = document.createElement("a");
		download.href = url;
		download.download = `${name}_${label}.webp`;
		download.textContent = "WebPを保存";

		card.append(image, title, download);
		resultsGrid.append(card);
	}

	async function generateImages() {
		if (!sourceImage) {
			setStatus("先にトークン画像を読み込んでください。", true);
			return;
		}

		let settings;
		try {
			settings = readSettings();
		} catch (error) {
			setStatus(error.message, true);
			return;
		}

		invalidateResults();
		const currentGeneration = generationId;
		const outputCanvas = document.createElement("canvas");
		const outputContext = outputCanvas.getContext("2d");
		outputCanvas.width = sourceImage.naturalWidth;
		outputCanvas.height = sourceImage.naturalHeight;
		generateButton.disabled = true;
		setStatus("画像を作成しています…", false);

		try {
			for (let index = 0; index < settings.count; index += 1) {
				if (currentGeneration !== generationId) {
					return;
				}
				const label = getLabel(settings, index);
				drawImage(outputContext, sourceImage, settings, label);
				const blob = await new Promise((resolve) => outputCanvas.toBlob(resolve, "image/webp", 0.92));
				if (!blob || blob.type !== "image/webp") {
					throw new Error("このブラウザーではWebP形式で保存できません。WebPに対応したブラウザーをご利用ください。");
				}
				if (currentGeneration !== generationId) {
					return;
				}
				createResultCard(label, settings.name, blob);
			}
			resultCount.textContent = `${settings.count}個`;
			setStatus(`${settings.count}個の画像を作成しました。各画像の「WebPを保存」からダウンロードできます。`, false);
		} catch (error) {
			if (currentGeneration === generationId) {
				clearResults();
				setStatus(error.message || "画像の作成に失敗しました。", true);
			}
		} finally {
			if (currentGeneration === generationId) {
				generateButton.disabled = false;
			}
		}
	}

	function setPositionFromPointer(event) {
		if (!sourceImage) {
			return;
		}
		const rect = previewCanvas.getBoundingClientRect();
		positionX.value = String(Math.round(((event.clientX - rect.left) / rect.width) * 100));
		positionY.value = String(Math.round(((event.clientY - rect.top) / rect.height) * 100));
		invalidateResults();
		updatePreview();
	}

	imageInput.addEventListener("change", (event) => loadImage(event.target.files[0]));
	sequenceType.addEventListener("change", () => {
		sequenceStart.value = sequenceType.value === "alphabet" ? "A" : "1";
		invalidateResults();
		updatePreview();
	});

	[fileName, sequenceStart, sequenceCount, fontFamily, fontSize, fontColor, positionX, positionY, fontBold].forEach((input) => {
		input.addEventListener("input", () => {
			if (input === fontColor) {
				fontColorValue.textContent = fontColor.value.toUpperCase();
			}
			invalidateResults();
			updatePreview();
		});
		input.addEventListener("change", () => {
			invalidateResults();
			updatePreview();
		});
	});

	generateButton.addEventListener("click", generateImages);
	previewCanvas.addEventListener("pointerdown", (event) => {
		previewCanvas.setPointerCapture(event.pointerId);
		setPositionFromPointer(event);
	});
	previewCanvas.addEventListener("pointermove", (event) => {
		if (event.buttons === 1) {
			setPositionFromPointer(event);
		}
	});

	uploadArea.addEventListener("dragover", (event) => {
		event.preventDefault();
		uploadArea.classList.add("dragging");
	});
	uploadArea.addEventListener("dragleave", () => uploadArea.classList.remove("dragging"));
	uploadArea.addEventListener("drop", (event) => {
		event.preventDefault();
		uploadArea.classList.remove("dragging");
		loadImage(event.dataTransfer.files[0]);
	});
})();
