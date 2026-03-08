const draggableElements = document.querySelectorAll(".draggable");
// limit droppables to the postcard's droppable so only one target exists
const droppableElements = document.querySelectorAll(".postcard .droppable");
const draggablePositions = {};

draggableElements.forEach(elem => {
  elem.addEventListener("dragstart", dragStart); // Fires as soon as the user starts dragging an item - This is where we can define the drag data
  // elem.addEventListener("drag", drag); // Fires when a dragged item (element or text selection) is dragged
  // elem.addEventListener("dragend", dragEnd); // Fires when a drag operation ends (such as releasing a mouse button or hitting the Esc key) - After the dragend event, the drag and drop operation is complete
});

droppableElements.forEach(elem => {
  elem.addEventListener("dragenter", dragEnter); // Fires when a dragged item enters a valid drop target
  elem.addEventListener("dragover", dragOver); // Fires when a dragged item is being dragged over a valid drop target, repeatedly while the draggable item is within the drop zone
  elem.addEventListener("dragleave", dragLeave); // Fires when a dragged item leaves a valid drop target
  elem.addEventListener("drop", drop); // Fires when an item is dropped on a valid drop target
});

// Randomize initial placement and rotation so items look "dropped"
function randomizeDraggables() {
  const draggables = document.querySelectorAll('.draggable');
  const padding = 8;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  // try to scatter around postcard if it exists
  const postcardImg = document.querySelector('.postcard img');
  let centerX = null, centerY = null, minR = null, maxR = null;
  if (postcardImg) {
    const pr = postcardImg.getBoundingClientRect();
    centerX = pr.left + pr.width / 2;
    centerY = pr.top + pr.height / 2;
    const base = Math.max(pr.width, pr.height);
    minR = base * 0.6 + 24; // start a bit outside postcard
    maxR = base * 1.6 + 140;
  }

  draggables.forEach(el => {
    el.style.position = 'absolute';
    el.style.transition = 'transform 0.2s, left 0.2s, top 0.2s';
    const w = el.offsetWidth || 60;
    const h = el.offsetHeight || 60;
    let x, y;
    if (centerX !== null) {
      const angleRad = Math.random() * Math.PI * 2;
      const r = Math.random() * (maxR - minR) + minR;
      x = Math.round(centerX + Math.cos(angleRad) * r - w / 2);
      y = Math.round(centerY + Math.sin(angleRad) * r - h / 2);
      x = Math.max(padding, Math.min(vw - w - padding, x));
      y = Math.max(padding, Math.min(vh - h - padding, y));
    } else {
      const maxX = Math.max(0, vw - w - padding);
      const maxY = Math.max(0, vh - h - padding);
      x = Math.floor(Math.random() * maxX);
      y = Math.floor((Math.random() * 0.5 + 0.45) * maxY);
    }
    const angle = Math.floor(Math.random() * 61) - 30;
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    el.style.transform = `rotate(${angle}deg)`;
    el.style.zIndex = String(100 + Math.floor(Math.random() * 50));
    // record initial randomized position/rotation
    if (el.id) {
      draggablePositions[el.id] = { left: el.style.left, top: el.style.top, transform: el.style.transform, transformNorm: normalizeTransform(el.style.transform), width: el.offsetWidth + 'px', height: el.offsetHeight + 'px' };
    }
  });
}

function normalizeTransform(transform) {
  if (!transform || transform === 'none') return '';
  const m = transform.match(/matrix\(([-0-9e., ]+)\)/);
  if (m) {
    const vals = m[1].split(',').map(s => parseFloat(s.trim()));
    const a = vals[0], b = vals[1];
    const angle = Math.round(Math.atan2(b, a) * (180 / Math.PI));
    return `rotate(${angle}deg)`;
  }
  return transform;
}

// Texts loaded from external JSON (id -> {left,right})
let textsData = {};

// Update the two postcard columns based on the draggable id placed in the droppable
function updatePostcardColumns(draggableId) {
  const cols = document.querySelectorAll('.postcard-columns .col');
  if (!cols || cols.length < 2) return;
  let leftText = '';
  let rightText = '';

  if (draggableId) {
    if (textsData && textsData[draggableId]) {
      leftText = textsData[draggableId].left || '';
      rightText = textsData[draggableId].right || '';
    } else {
      const el = document.getElementById(draggableId);
      if (el && el.dataset) {
        leftText = el.dataset.left || '';
        rightText = el.dataset.right || '';
      }
    }
  }

  // default placeholder when empty
  if (!leftText && !rightText) {
    leftText = "";
    rightText = "<h2>The Void...</h2></br>Drag and drop a stamp onto the box to see it's message!";
  }

  setColumnContent(cols[0], leftText);
  setColumnContent(cols[1], rightText);
}

function setColumnContent(el, text) {
  if (!text) { el.textContent = ''; return; }
  const hasHtml = /<[^>]+>/.test(text);
  if (hasHtml) {
    el.innerHTML = text;
  } else {
    el.innerHTML = text.replace(/\n/g, '<br>');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  // Prefer inline JSON (useful for file:// previews); otherwise fetch ./texts.json
  const inlineEl = document.getElementById('texts-json');
  const continueInit = () => {
    setTimeout(() => {
      randomizeDraggables();
      const initialId = 'stamp-about-me';
      const el = document.getElementById(initialId);
      const droppable = document.querySelector('.postcard .droppable');
      if (el && droppable) {
        const cs = window.getComputedStyle(el);
        draggablePositions[initialId] = draggablePositions[initialId] || { left: cs.left, top: cs.top, transform: cs.transform, transformNorm: normalizeTransform(cs.transform), width: el.offsetWidth + 'px', height: el.offsetHeight + 'px' };
        placeIntoDroppable(droppable, initialId, el);
        updatePostcardColumns(initialId);
      }
    }, 50);
  };

  if (inlineEl) {
    try { textsData = JSON.parse(inlineEl.textContent); } catch (e) { textsData = {}; }
    continueInit();
  } else {
    fetch('./texts.json').then(r => r.json()).then(j => { textsData = j; }).catch(() => { textsData = {}; }).finally(() => { continueInit(); });
  }
});

// Drag and Drop Functions

//Events fired on the drag target

function dragStart(event) {
  const id = event.target.id;
  // record current position as the source spot for potential swaps
  const cs = window.getComputedStyle(event.target);
  if (id) draggablePositions[id] = { left: cs.left, top: cs.top, transform: cs.transform, transformNorm: normalizeTransform(cs.transform), width: event.target.offsetWidth + 'px', height: event.target.offsetHeight + 'px' };
  // If this element is currently placed inside a droppable, clear that droppable
  document.querySelectorAll('.postcard .droppable').forEach(d => {
    if (d.dataset.currentId === id) {
      delete d.dataset.currentId;
      d.classList.remove('dropped');
      d.style.backgroundColor = '';
      updatePostcardColumns(null);
    }
  });
  try {
    event.dataTransfer.effectAllowed = 'move';
  } catch (e) {}
  event.dataTransfer.setData("text", id);
  try {
    const ghost = event.target.cloneNode(true);
    ghost.style.position = 'absolute';
    ghost.style.top = '-10000px';
    ghost.style.left = '-10000px';
    ghost.style.margin = '0';
    ghost.style.pointerEvents = 'none';
    document.body.appendChild(ghost);
    const w = ghost.offsetWidth || 40;
    const h = ghost.offsetHeight || 40;
    if (event.dataTransfer.setDragImage) event.dataTransfer.setDragImage(ghost, Math.round(w/2), Math.round(h/2));
    setTimeout(() => { if (ghost && ghost.parentNode) ghost.parentNode.removeChild(ghost); }, 0);
  } catch (e) {}
}

// allow dropping anywhere on the page and keep element at drop coords
// allow dropping anywhere on the page; let droppable-specific handlers run when appropriate
document.addEventListener('dragover', (e) => e.preventDefault());
document.addEventListener('drop', (event) => {
  event.preventDefault();
  const id = event.dataTransfer.getData('text');
  if(!id) return;
  const el = document.getElementById(id);
  if(!el) return;
  // If dropped near a droppable, place into the nearest droppable instead of free-space
  const dropX = event.clientX;
  const dropY = event.clientY;
  let nearest = null;
  let nearestDist = Infinity;
  droppableElements.forEach(d => {
    const r = d.getBoundingClientRect();
    const cx = r.left + r.width/2;
    const cy = r.top + r.height/2;
    const dx = cx - dropX;
    const dy = cy - dropY;
    const dist = Math.hypot(dx, dy);
    if (dist < nearestDist) { nearestDist = dist; nearest = { el: d, rect: r }; }
  });
  if (nearest) {
    const thresh = Math.max(nearest.rect.width, nearest.rect.height) * 0.6;
    if (nearestDist <= thresh) {
      placeIntoDroppable(nearest.el, id, el);
      return;
    }
  }
  // place element centered on cursor (free space)
  const w = el.offsetWidth || 60;
  const h = el.offsetHeight || 60;
  const x = dropX - w / 2;
  const y = dropY - h / 2;
  el.style.left = x + 'px';
  el.style.top = y + 'px';
  el.style.position = 'absolute';
  const stored = draggablePositions[id] || {};
  if (stored.width) el.style.width = stored.width;
  if (stored.height) el.style.height = stored.height;
  el.style.zIndex = String(200 + Math.floor(Math.random() * 100));
  el.classList.add('placed');
  el.setAttribute('draggable', 'true');
  draggablePositions[id] = { left: el.style.left, top: el.style.top, transform: el.style.transform, transformNorm: normalizeTransform(el.style.transform), width: el.style.width || stored.width, height: el.style.height || stored.height };
});

function placeIntoDroppable(droppable, id, el) {
  const droppableId = droppable.getAttribute('data-draggable-id');
  const existingId = droppable.dataset.currentId;
  if (existingId && existingId !== id) {
    const prev = document.getElementById(existingId);
    if (prev) {
      const sourcePos = draggablePositions[id] || {};
      if (sourcePos && sourcePos.left && sourcePos.top) {
        prev.style.position = 'absolute';
        prev.style.left = sourcePos.left;
        prev.style.top = sourcePos.top;
        prev.style.transform = sourcePos.transformNorm || sourcePos.transform || prev.style.transform;
        if (sourcePos.width) prev.style.width = sourcePos.width;
        if (sourcePos.height) prev.style.height = sourcePos.height;
        prev.style.zIndex = String(100 + Math.floor(Math.random() * 50));
      } else {
        const rect = droppable.getBoundingClientRect();
        prev.style.position = 'absolute';
        prev.style.left = (rect.right + 12) + 'px';
        prev.style.top = rect.top + 'px';
        prev.style.zIndex = String(100 + Math.floor(Math.random() * 50));
      }
      prev.classList.remove('placed');
      prev.classList.remove('dragged');
      prev.setAttribute('draggable', 'true');
      if (sourcePos) draggablePositions[existingId] = { left: prev.style.left, top: prev.style.top, transform: prev.style.transform, width: prev.style.width, height: prev.style.height };
    }
    delete droppable.dataset.currentId;
    droppable.classList.remove('dropped');
    droppable.style.backgroundColor = '';
    updatePostcardColumns(null);
  }
  // size slightly larger than droppable so borders are hidden, then position centered
  const rect = droppable.getBoundingClientRect();
  el.style.position = 'absolute';
  el.style.transform = 'rotate(0deg)';
  const scale = 1.2; // place at 108% so droppable border is covered
  const placedW = Math.round(rect.width * scale);
  const placedH = Math.round(rect.height * scale);
  el.style.width = placedW + 'px';
  el.style.height = placedH + 'px';
  el.style.left = (rect.left - Math.round((placedW - rect.width) / 2)) + 'px';
  el.style.top = (rect.top - Math.round((placedH - rect.height) / 2)) + 'px';
  el.style.zIndex = String(300 + Math.floor(Math.random() * 100));
  el.classList.add('placed');
  el.classList.remove('dragged');
  el.setAttribute('draggable', 'true');
  draggablePositions[id] = { left: el.style.left, top: el.style.top, transform: el.style.transform, transformNorm: normalizeTransform(el.style.transform), width: el.style.width, height: el.style.height };
  droppable.dataset.currentId = id;
  updatePostcardColumns(id);
  if (id === droppableId) {
    droppable.classList.add('dropped');
    droppable.style.backgroundColor = window.getComputedStyle(el).color;
  }
}

//Events fired on the drop target

function dragEnter(event) {
  if(!event.target.classList.contains("dropped")) {
    event.target.classList.add("droppable-hover");
  }
}

function dragOver(event) {
  if(!event.target.classList.contains("dropped")) {
    event.preventDefault(); // Prevent default to allow drop
  }
}

function dragLeave(event) {
  if(!event.target.classList.contains("dropped")) {
    event.target.classList.remove("droppable-hover");
  }
}

function drop(event) {
  event.preventDefault(); // prevent default handling
  const droppable = event.currentTarget || event.target.closest('.droppable');
  if(!droppable) return;
  droppable.classList.remove("droppable-hover");
  const id = event.dataTransfer.getData("text");
  if(!id) return;
  const el = document.getElementById(id);
  if(!el) return;
  const droppableId = droppable.getAttribute('data-draggable-id');

  // If droppable already contains a placed item, remove/return it to free space
  const existingId = droppable.dataset.currentId;
  if (existingId && existingId !== id) {
    const prev = document.getElementById(existingId);
    if (prev) {
      // swap: move the previous item back to the dragged element's original position if known
      const sourcePos = draggablePositions[id];
      if (sourcePos && sourcePos.left && sourcePos.top) {
        prev.style.position = 'absolute';
        prev.style.left = sourcePos.left;
        prev.style.top = sourcePos.top;
        // apply the incoming element's normalized rotation to the kicked-out item
          prev.style.transform = sourcePos.transformNorm || sourcePos.transform || prev.style.transform;
          if (sourcePos.width) prev.style.width = sourcePos.width;
          if (sourcePos.height) prev.style.height = sourcePos.height;
          prev.style.zIndex = String(100 + Math.floor(Math.random() * 50));
      } else {
        // fallback: place previous item just outside the droppable (to the right)
        const rect = droppable.getBoundingClientRect();
        prev.style.position = 'absolute';
        prev.style.left = (rect.right + 12) + 'px';
        prev.style.top = rect.top + 'px';
        prev.style.zIndex = String(100 + Math.floor(Math.random() * 50));
      }
      prev.classList.remove('placed');
      prev.classList.remove('dragged');
      prev.setAttribute('draggable', 'true');
      // update stored position for swapped element (include size)
      if (sourcePos) draggablePositions[existingId] = { left: prev.style.left, top: prev.style.top, transform: prev.style.transform, width: prev.style.width, height: prev.style.height };
    }
    delete droppable.dataset.currentId;
    droppable.classList.remove('dropped');
    droppable.style.backgroundColor = '';
  }

  // Place the dragged element sized slightly larger than the droppable and center it
  const rect = droppable.getBoundingClientRect();
  el.style.position = 'absolute';
  el.style.transform = 'rotate(0deg)';
  const scaleDrop = 1.08;
  const placedW2 = Math.round(rect.width * scaleDrop);
  const placedH2 = Math.round(rect.height * scaleDrop);
  el.style.width = placedW2 + 'px';
  el.style.height = placedH2 + 'px';
  el.style.left = (rect.left - Math.round((placedW2 - rect.width) / 2)) + 'px';
  el.style.top = (rect.top - Math.round((placedH2 - rect.height) / 2)) + 'px';
  el.style.zIndex = String(300 + Math.floor(Math.random() * 100));
  el.classList.add('placed');
  el.classList.remove('dragged');
  el.setAttribute('draggable', 'true');

  // mark droppable as containing this item
  droppable.dataset.currentId = id;
  // if it's the correct matching id, mark dropped state & color
  if (id === droppableId) {
    droppable.classList.add('dropped');
    droppable.style.backgroundColor = window.getComputedStyle(el).color;
  }

  // update stored position for placed element (include size)
  draggablePositions[id] = { left: el.style.left, top: el.style.top, transform: el.style.transform, transformNorm: normalizeTransform(el.style.transform), width: el.style.width, height: el.style.height };
}