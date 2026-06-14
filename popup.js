document.addEventListener('DOMContentLoaded', function() {
  const sectionsContainer = document.getElementById('sections');
  const tabBtns = document.querySelectorAll('.tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');
  const exportBtn = document.getElementById('exportBtn');
  const importBtn = document.getElementById('importBtn');
  const importFile = document.getElementById('importFile');
  const newSectionInput = document.getElementById('newSectionInput');
  const addSectionBtn = document.getElementById('addSectionBtn');
  const notesField = document.getElementById('notes');
  const notesResizeHandle = document.getElementById('notesResizeHandle');
  const notesTabField = document.getElementById('notesTabField');

  // Ctrl/Cmd+B toggles bold. For a contenteditable field (the notes box) this
  // applies real bold formatting; for plain inputs it wraps the selection in
  // **bold** markdown markers.
  function enableBoldShortcut(field) {
    field.addEventListener('keydown', function(e) {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'b') return;
      e.preventDefault();

      if (field.isContentEditable) {
        document.execCommand('bold');
        field.dispatchEvent(new Event('input', { bubbles: true }));
        return;
      }

      const value = field.value;
      const start = field.selectionStart;
      const end = field.selectionEnd;
      const selected = value.slice(start, end);

      field.value = value.slice(0, start) + '**' + selected + '**' + value.slice(end);

      // Keep the inner text selected (or place the cursor between the markers)
      field.selectionStart = start + 2;
      field.selectionEnd = end + 2;

      // Notify listeners (e.g. notes auto-save) that the value changed
      field.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }

  enableBoldShortcut(notesField);
  enableBoldShortcut(notesTabField);
  enableBoldShortcut(newSectionInput);

  // Load and persist notes (and the user's chosen height)
  chrome.storage.local.get(['notes', 'notesHeight'], function(result) {
    notesField.innerHTML = result.notes || '';
    if (result.notesHeight) {
      notesField.style.height = result.notesHeight;
    }
  });

  notesField.addEventListener('input', function() {
    chrome.storage.local.set({ notes: notesField.innerHTML });
  });

  // Load and persist notes tab field
  chrome.storage.local.get(['notesTabContent'], function(result) {
    notesTabField.innerHTML = result.notesTabContent || '';
  });

  notesTabField.addEventListener('input', function() {
    chrome.storage.local.set({ notesTabContent: notesTabField.innerHTML });
  });

  // Custom resize: drag anywhere along the bottom border to change height
  const NOTES_MIN_HEIGHT = 40;
  let notesResizing = false;
  let notesStartY = 0;
  let notesStartHeight = 0;

  notesResizeHandle.addEventListener('mousedown', function(e) {
    e.preventDefault();
    notesResizing = true;
    notesStartY = e.clientY;
    notesStartHeight = notesField.offsetHeight;
    document.body.style.userSelect = 'none';
  });

  document.addEventListener('mousemove', function(e) {
    if (!notesResizing) return;
    const newHeight = Math.max(NOTES_MIN_HEIGHT, notesStartHeight + (e.clientY - notesStartY));
    notesField.style.height = newHeight + 'px';
  });

  document.addEventListener('mouseup', function() {
    if (!notesResizing) return;
    notesResizing = false;
    document.body.style.userSelect = '';
    chrome.storage.local.set({ notesHeight: notesField.style.height });
  });

  // Tab switching
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      tabBtns.forEach(b => b.classList.remove('active'));
      tabContents.forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(btn.dataset.tab + '-tab').classList.add('active');
    });
  });

  // Confetti animation
  function createConfetti() {
    const colors = ['#667eea', '#764ba2', '#f093fb', '#f5576c', '#4facfe', '#00f2fe', '#43e97b', '#38f9d7'];
    const shapes = ['rect', 'triangle', 'circle'];
    const container = document.body;
    
    for (let i = 0; i < 150; i++) {
      const confetti = document.createElement('div');
      confetti.className = 'confetti';
      
      const shape = shapes[Math.floor(Math.random() * shapes.length)];
      const shapeEl = document.createElement('div');
      shapeEl.className = `confetti-${shape}`;
      
      const color = colors[Math.floor(Math.random() * colors.length)];
      if (shape === 'triangle') {
        shapeEl.style.borderBottomColor = color;
      } else {
        shapeEl.style.backgroundColor = color;
      }
      
      const left = Math.random() * 380;
      const duration = 3 + Math.random() * 2;
      const delay = Math.random() * 0.5;
      
      shapeEl.style.left = left + 'px';
      shapeEl.style.animationDuration = duration + 's';
      shapeEl.style.animationDelay = delay + 's';
      
      confetti.appendChild(shapeEl);
      container.appendChild(confetti);
      
      setTimeout(() => {
        confetti.remove();
      }, (duration + delay) * 1000);
    }
  }

  // Default sections
  const defaultSections = ['Work', 'Personal'];

  // Load data from chrome.storage.local
  chrome.storage.local.get(['todoSections'], function(result) {
    let sectionsData = result.todoSections || [];
    
    // Convert old format (object) to new format (array) if needed
    if (!Array.isArray(sectionsData)) {
      const oldData = sectionsData;
      sectionsData = [];
      delete oldData['Shopping'];
      delete oldData['Other'];
      Object.keys(oldData).forEach(sectionName => {
        sectionsData.push({ name: sectionName, todos: oldData[sectionName] });
      });
    }
    
    // Remove unwanted sections
    sectionsData = sectionsData.filter(s => s.name !== 'Shopping' && s.name !== 'Other');
    
    // Initialize sections if empty
    defaultSections.forEach(section => {
      if (!sectionsData.find(s => s.name === section)) {
        sectionsData.push({ name: section, todos: [] });
      }
    });

    // Priority cycle for the bubble: red -> yellow -> green -> red ...
    const priorities = ['red', 'yellow', 'green'];

    // Normalize todos to objects { text, priority } (older data stored plain strings)
    function normalizeTodos() {
      sectionsData.forEach(section => {
        section.todos = section.todos.map(todo => {
          if (typeof todo === 'string') {
            return { text: todo, priority: 'green' };
          }
          if (!todo.priority) todo.priority = 'green';
          return todo;
        });
      });
    }
    normalizeTodos();

    // Save to chrome.storage.local
    function saveData() {
      chrome.storage.local.set({ todoSections: sectionsData });
    }

    // Render all sections
    function renderSections() {
      sectionsContainer.innerHTML = '';
      
      sectionsData.forEach((sectionData, index) => {
        const section = document.createElement('div');
        section.className = 'section';
        section.draggable = true;
        section.dataset.index = index;

        // Section header with title and add button
        const header = document.createElement('div');
        header.className = 'section-header';

        const title = document.createElement('div');
        title.className = 'section-title';
        title.textContent = sectionData.name;

        const addBtn = document.createElement('button');
        addBtn.className = 'add-btn';
        addBtn.textContent = '+';
        addBtn.title = 'Add todo to ' + sectionData.name;
        addBtn.style.display = 'none';

        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'delete-section-btn';
        deleteBtn.textContent = '\u00d7';
        deleteBtn.title = 'Delete ' + sectionData.name;
        deleteBtn.addEventListener('click', function(e) {
          e.stopPropagation();
          const count = sectionData.todos.length;
          const msg = count > 0
            ? `Delete "${sectionData.name}" and its ${count} todo(s)?`
            : `Delete "${sectionData.name}"?`;
          if (confirm(msg)) {
            sectionsData.splice(index, 1);
            saveData();
            renderSections();
          }
        });

        header.appendChild(title);
        header.appendChild(addBtn);
        header.appendChild(deleteBtn);

        // Input section (always visible)
        const inputSection = document.createElement('div');
        inputSection.className = 'input-section';

        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'todo-input';
        input.placeholder = 'Add to ' + sectionData.name + '...';
        enableBoldShortcut(input);

        inputSection.appendChild(input);

        // Todo list
        const todoList = document.createElement('ul');
        todoList.className = 'todo-list';

        // Render todos for this section
        sectionData.todos.forEach((todo, todoIndex) => {
          const li = document.createElement('li');
          li.className = 'todo-item';
          li.dataset.todoIndex = todoIndex;

          // Priority bubble - click to rotate red -> yellow -> green
          const bubble = document.createElement('span');
          bubble.className = 'priority-bubble priority-' + todo.priority;
          bubble.title = 'Priority: ' + todo.priority;
          bubble.addEventListener('click', function(e) {
            e.stopPropagation();
            const current = priorities.indexOf(todo.priority);
            const next = priorities[(current + 1) % priorities.length];
            sectionsData[index].todos[todoIndex].priority = next;
            saveData();
            renderSections();
          });

          const checkbox = document.createElement('input');
          checkbox.type = 'checkbox';
          checkbox.addEventListener('change', function() {
            if (this.checked) {
              createConfetti();
              sectionsData[index].todos.splice(todoIndex, 1);
              saveData();
              renderSections();
            }
          });

          const span = document.createElement('span');
          span.className = 'todo-text';
          span.textContent = todo.text;
          span.draggable = true;
          span.style.cursor = 'move';

          // Double-click to edit the todo text inline
          span.addEventListener('dblclick', function(e) {
            e.stopPropagation();

            const editInput = document.createElement('input');
            editInput.type = 'text';
            editInput.className = 'todo-edit-input';
            editInput.value = todo.text;
            enableBoldShortcut(editInput);

            li.replaceChild(editInput, span);
            editInput.focus();
            editInput.select();

            let committed = false;

            function commit() {
              if (committed) return;
              committed = true;
              const newText = editInput.value.trim();
              if (newText && newText !== todo.text) {
                sectionsData[index].todos[todoIndex].text = newText;
                saveData();
              }
              renderSections();
            }

            function cancel() {
              if (committed) return;
              committed = true;
              renderSections();
            }

            editInput.addEventListener('keydown', function(ev) {
              if (ev.key === 'Enter') {
                ev.preventDefault();
                commit();
              } else if (ev.key === 'Escape') {
                ev.preventDefault();
                cancel();
              }
            });

            editInput.addEventListener('blur', commit);
          });

          li.appendChild(bubble);
          li.appendChild(checkbox);
          li.appendChild(span);
          todoList.appendChild(li);

          // Drag and drop events for todo items.
          // stopPropagation prevents the parent section's drag handlers from
          // interfering (overwriting the drag payload / double-handling drop).
          span.addEventListener('dragstart', function(e) {
            e.stopPropagation();
            e.dataTransfer.setData('text/plain', JSON.stringify({
              type: 'todo',
              sectionIndex: index,
              todoIndex: todoIndex
            }));
            li.classList.add('dragging-todo');
          });

          span.addEventListener('dragend', function(e) {
            e.stopPropagation();
            li.classList.remove('dragging-todo');
            document.querySelectorAll('.todo-item').forEach(item => item.classList.remove('drag-over-todo'));
          });

          li.addEventListener('dragover', function(e) {
            e.preventDefault();
            e.stopPropagation();
            if (!li.classList.contains('dragging-todo')) {
              li.classList.add('drag-over-todo');
            }
          });

          li.addEventListener('dragleave', function(e) {
            e.stopPropagation();
            li.classList.remove('drag-over-todo');
          });

          li.addEventListener('drop', function(e) {
            e.preventDefault();
            e.stopPropagation();
            li.classList.remove('drag-over-todo');

            let data;
            try {
              data = JSON.parse(e.dataTransfer.getData('text/plain'));
            } catch (err) {
              return;
            }
            if (!data || data.type !== 'todo') return;

            const fromSectionIndex = data.sectionIndex;
            const fromTodoIndex = data.todoIndex;
            const toSectionIndex = index;
            const toTodoIndex = todoIndex;

            // Dropped onto itself - nothing to do
            if (fromSectionIndex === toSectionIndex && fromTodoIndex === toTodoIndex) {
              return;
            }

            // Remove the dragged todo from its source section
            const [movedTodo] = sectionsData[fromSectionIndex].todos.splice(fromTodoIndex, 1);
            // Insert at the drop target's position (works for both same- and
            // cross-section moves, and both drag directions)
            sectionsData[toSectionIndex].todos.splice(toTodoIndex, 0, movedTodo);

            saveData();
            renderSections();
          });
        });

        // Add todo
        function addTodo() {
          const text = input.value.trim();
          if (text) {
            sectionsData[index].todos.push({ text: text, priority: 'green' });
            saveData();
            renderSections();
          }
        }

        input.addEventListener('keypress', function(e) {
          if (e.key === 'Enter') {
            addTodo();
          }
        });

        // Drag and drop events for sections
        section.addEventListener('dragstart', function(e) {
          e.dataTransfer.setData('text/plain', JSON.stringify({
            type: 'section',
            sectionIndex: index
          }));
          section.classList.add('dragging');
        });

        section.addEventListener('dragend', function() {
          section.classList.remove('dragging');
          document.querySelectorAll('.section').forEach(s => s.classList.remove('drag-over'));
        });

        section.addEventListener('dragover', function(e) {
          e.preventDefault();
          const draggingSection = document.querySelector('.dragging');
          if (draggingSection !== section) {
            section.classList.add('drag-over');
          }
        });

        section.addEventListener('dragleave', function() {
          section.classList.remove('drag-over');
        });

        section.addEventListener('drop', function(e) {
          e.preventDefault();
          section.classList.remove('drag-over');

          let data;
          try {
            data = JSON.parse(e.dataTransfer.getData('text/plain'));
          } catch (err) {
            return;
          }
          // Only handle section drags here; ignore todo drags
          if (!data || data.type !== 'section') return;

          const fromIndex = data.sectionIndex;
          const toIndex = index;

          if (fromIndex !== toIndex) {
            const [movedSection] = sectionsData.splice(fromIndex, 1);
            sectionsData.splice(toIndex, 0, movedSection);
            saveData();
            renderSections();
          }
        });

        section.appendChild(header);
        section.appendChild(inputSection);
        section.appendChild(todoList);
        sectionsContainer.appendChild(section);
      });
    }

    // Add a new section
    function addSection() {
      const name = newSectionInput.value.trim();
      if (!name) return;
      if (sectionsData.some(s => s.name.toLowerCase() === name.toLowerCase())) {
        alert('A section with that name already exists.');
        return;
      }
      sectionsData.push({ name: name, todos: [] });
      newSectionInput.value = '';
      saveData();
      renderSections();
    }

    addSectionBtn.addEventListener('click', addSection);
    newSectionInput.addEventListener('keypress', function(e) {
      if (e.key === 'Enter') {
        addSection();
      }
    });

    // Export to JSON
    exportBtn.addEventListener('click', function() {
      const dataStr = JSON.stringify(sectionsData, null, 2);
      const blob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const timestamp = new Date().toISOString().slice(0, 10);
      chrome.downloads.download({
        url: url,
        filename: `todo-backup-${timestamp}.json`
      });
    });

    // Import from JSON
    importBtn.addEventListener('click', function() {
      importFile.click();
    });

    importFile.addEventListener('change', function(e) {
      const file = e.target.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = function(event) {
          try {
            const importedData = JSON.parse(event.target.result);
            
            // Convert old format to new format if needed
            let importedSections = importedData;
            if (!Array.isArray(importedData)) {
              importedSections = [];
              Object.keys(importedData).forEach(sectionName => {
                importedSections.push({ name: sectionName, todos: importedData[sectionName] });
              });
            }
            
            // Normalize an imported todo (supports old plain-string format)
            const normalizeImported = todo => typeof todo === 'string'
              ? { text: todo, priority: 'green' }
              : { text: todo.text, priority: todo.priority || 'green' };

            // Merge: combine existing and imported data
            importedSections.forEach(importedSection => {
              const existingSection = sectionsData.find(s => s.name === importedSection.name);
              if (existingSection) {
                // Merge arrays, avoiding duplicates (by text)
                importedSection.todos.forEach(todo => {
                  const normalized = normalizeImported(todo);
                  if (!existingSection.todos.some(t => t.text === normalized.text)) {
                    existingSection.todos.push(normalized);
                  }
                });
              } else {
                // Add new section
                sectionsData.push({
                  name: importedSection.name,
                  todos: importedSection.todos.map(normalizeImported)
                });
              }
            });
            
            // Remove unwanted sections
            sectionsData = sectionsData.filter(s => s.name !== 'Shopping' && s.name !== 'Other');
            
            saveData();
            renderSections();
            alert('Import successful!');
          } catch (error) {
            alert('Error importing file: Invalid JSON format');
          }
        };
        reader.readAsText(file);
        // Reset file input
        importFile.value = '';
      }
    });

    // Initial render
    renderSections();
  });
});
