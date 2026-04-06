// State management
const state = {
  user: null,
  questions: [],
  answers: {},
  result: null
};

document.addEventListener("DOMContentLoaded", () => {
  const savedUser = localStorage.getItem('jlpt_user');
  if (savedUser) {
    state.user = JSON.parse(savedUser);
  }

  const page = document.body.dataset.page;

  if (page === 'login') {
    if (state.user) {
      window.location.href = 'test.html';
      return;
    }
    document.getElementById('loginForm').addEventListener('submit', loginHandler);
  } 
  else if (page === 'test') {
    if (!state.user) {
      window.location.href = 'index.html';
      return;
    }
    loadQuestions();
  } 
  else if (page === 'result') {
    if (!state.user || !localStorage.getItem('jlpt_result')) {
      window.location.href = 'index.html';
      return;
    }
    renderResult();
  }
});

// Login Handlers
async function loginHandler(e) {
  e.preventDefault();
  const idInput = document.getElementById('userId').value;
  const passInput = document.getElementById('password').value;
  const errorEl = document.getElementById('loginError');
  
  try {
    const res = await fetch('./data/users.json');
    const data = await res.json();
    
    const user = data.users.find(u => u.id === idInput && u.password === passInput);
    
    if (user) {
      localStorage.setItem('jlpt_user', JSON.stringify(user));
      window.location.href = 'test.html';
    } else {
      errorEl.textContent = "Invalid ID or password.";
      errorEl.style.display = 'block';
    }
  } catch (err) {
    errorEl.textContent = "Error loading user data.";
    errorEl.style.display = 'block';
    console.error(err);
  }
}

function handleLogout() {
  localStorage.removeItem('jlpt_user');
  localStorage.removeItem('jlpt_result');
  window.location.href = 'index.html';
}

// Test Handlers
async function loadQuestions() {
  try {
    const res = await fetch('./data/questions.json');
    const data = await res.json();
    state.questions = data.questions;
    
    document.getElementById('userNameDisplay').textContent = state.user.name;
    document.getElementById('logoutBtn').addEventListener('click', handleLogout);
    
    renderQuestions();
    updateProgress();
    
    document.getElementById('submitTestBtn').addEventListener('click', handleSubmit);
  } catch (err) {
    console.error("Failed to load questions:", err);
    document.getElementById('testContainer').innerHTML = "<p>Error loading test.</p>";
  }
}

function renderQuestions() {
  const container = document.getElementById('testContainer');
  container.innerHTML = '';
  
  state.questions.forEach((q, index) => {
    const card = document.createElement('div');
    card.className = 'question-card';
    
    const title = document.createElement('div');
    title.className = 'question-title';
    title.textContent = `${index + 1}. ${q.question}`;
    card.appendChild(title);
    
    const optionsGroup = document.createElement('div');
    optionsGroup.className = 'options-group';
    
    q.options.forEach((opt) => {
      const label = document.createElement('label');
      label.className = 'option-label';
      label.innerHTML = `
        <input type="radio" name="q_${q.id}" value="${opt}">
        <span>${opt}</span>
      `;
      
      label.querySelector('input').addEventListener('change', (e) => {
        const allLabels = optionsGroup.querySelectorAll('.option-label');
        allLabels.forEach(l => l.classList.remove('selected'));
        label.classList.add('selected');
        state.answers[q.id] = e.target.value;
        updateProgress();
      });
      
      optionsGroup.appendChild(label);
    });
    
    card.appendChild(optionsGroup);
    container.appendChild(card);
  });
}

function updateProgress() {
  const answeredCount = Object.keys(state.answers).length;
  const total = state.questions.length;
  const progress = total === 0 ? 0 : (answeredCount / total) * 100;
  
  const progressBar = document.getElementById('progressBar');
  if (progressBar) {
    progressBar.style.width = `${progress}%`;
  }
}

function handleSubmit() {
  if (Object.keys(state.answers).length < state.questions.length) {
    if (!confirm('You have unanswered questions. Are you sure you want to submit?')) {
      return;
    }
  }
  calculateScore();
}

function calculateScore() {
  let correctCount = 0;
  const breakdown = [];
  
  state.questions.forEach(q => {
    const userAns = state.answers[q.id] || null;
    const isCorrect = userAns === q.answer;
    if (isCorrect) correctCount++;
    
    breakdown.push({
      question: q.question,
      userAnswer: userAns,
      correctAnswer: q.answer,
      isCorrect: isCorrect
    });
  });
  
  const totalScore = Math.round((correctCount / state.questions.length) * 100);
  
  const resultData = {
    score: totalScore,
    correct: correctCount,
    wrong: state.questions.length - correctCount,
    total: state.questions.length,
    breakdown: breakdown,
    date: new Date().toISOString()
  };
  
  localStorage.setItem('jlpt_result', JSON.stringify(resultData));
  window.location.href = 'result.html';
}

// Result Handlers
function renderResult() {
  const resultData = JSON.parse(localStorage.getItem('jlpt_result'));
  
  document.getElementById('resUserName').textContent = state.user.name;
  document.getElementById('resScore').textContent = `${resultData.score}%`;
  document.getElementById('resCorrect').textContent = resultData.correct;
  document.getElementById('resWrong').textContent = resultData.wrong;
  
  const container = document.getElementById('breakdownContainer');
  container.innerHTML = '';
  
  resultData.breakdown.forEach((bd, index) => {
    const card = document.createElement('div');
    card.className = `breakdown-card ${bd.isCorrect ? 'correct' : 'wrong'}`;
    
    card.innerHTML = `
      <div class="bd-question">${index + 1}. ${bd.question}</div>
      <div class="bd-answers">
        <div class="bd-user-ans">
          <span class="badge ${bd.isCorrect ? 'correct' : 'wrong'}">Your Answer</span>
          ${bd.userAnswer ? bd.userAnswer : '<i style="color:var(--text-muted)">No Answer</i>'}
        </div>
        ${!bd.isCorrect ? `
          <div class="bd-correct-ans">
            <span class="badge correct">Correct Answer</span>
            ${bd.correctAnswer}
          </div>
        ` : ''}
      </div>
    `;
    
    container.appendChild(card);
  });
  
  document.getElementById('logoutBtn').addEventListener('click', handleLogout);
  document.getElementById('retakeBtn').addEventListener('click', () => {
    localStorage.removeItem('jlpt_result');
    window.location.href = 'test.html';
  });
  document.getElementById('pdfBtn').addEventListener('click', generatePDF);
}

// PDF Generation
function generatePDF() {
  const pdfBtn = document.getElementById('pdfBtn');
  pdfBtn.textContent = 'Generating...';
  pdfBtn.disabled = true;
  
  const container = document.querySelector('.container');
  const actionBtns = document.querySelector('.action-buttons');
  actionBtns.style.display = 'none'; // Hide buttons in PDF
  
  setTimeout(() => {
    html2canvas(container, { scale: 2, useCORS: true }).then(canvas => {
      const imgData = canvas.toDataURL('image/png');
      const { jsPDF } = window.jspdf;
      
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
      
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      pdf.save(`JLPT_Result_${state.user.name}.pdf`);
      
      actionBtns.style.display = 'flex'; // Restore buttons
      pdfBtn.textContent = 'Download Result as PDF';
      pdfBtn.disabled = false;
    }).catch(err => {
      console.error(err);
      actionBtns.style.display = 'flex';
      pdfBtn.textContent = 'Download Result as PDF';
      pdfBtn.disabled = false;
      alert('Error generating PDF.');
    });
  }, 100);
}
