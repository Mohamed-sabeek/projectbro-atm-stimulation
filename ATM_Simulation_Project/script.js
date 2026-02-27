// ============================================
//  ATM Simulation — Core Logic
// ============================================

// --- Account State ---
const DEFAULTS = { pin: '1234', balance: 10000 };
let pin = localStorage.getItem('atm_pin') || DEFAULTS.pin;
let balance = parseFloat(localStorage.getItem('atm_balance')) || DEFAULTS.balance;
let transactions = JSON.parse(localStorage.getItem('atm_transactions') || '[]');
let attempts = 0;
const MAX_ATTEMPTS = 3;

// Initialize Hint
updatePinHint();

// --- Save to localStorage ---
function saveState() {
    localStorage.setItem('atm_pin', pin);
    localStorage.setItem('atm_balance', balance.toString());
    localStorage.setItem('atm_transactions', JSON.stringify(transactions));
}

// --- PIN Entry ---
let enteredPin = '';

function pressKey(digit) {
    if (enteredPin.length >= 4) return;
    enteredPin += digit;
    updateDots();
}

function clearPin() {
    enteredPin = enteredPin.slice(0, -1);
    updateDots();
}

function updateDots() {
    const dots = document.querySelectorAll('#pin-dots .dot');
    dots.forEach((dot, i) => {
        if (i < enteredPin.length) {
            dot.classList.add('filled');
        } else {
            dot.classList.remove('filled');
        }
    });
}

function submitPin() {
    const errorEl = document.getElementById('login-error');

    if (enteredPin.length !== 4) {
        errorEl.textContent = 'Please enter a 4-digit PIN.';
        return;
    }

    if (enteredPin === pin) {
        // Successful login
        attempts = 0;
        enteredPin = '';
        updateDots();
        errorEl.textContent = '';
        showScreen('screen-menu');
    } else {
        attempts++;
        const remaining = MAX_ATTEMPTS - attempts;

        if (remaining <= 0) {
            errorEl.textContent = '❌ Account locked! Too many failed attempts.';
            // Disable keypad
            document.querySelectorAll('.key').forEach(k => k.disabled = true);
        } else {
            errorEl.textContent = `❌ Incorrect PIN. ${remaining} attempt(s) remaining.`;
        }

        enteredPin = '';
        updateDots();
    }
}

// --- Screen Navigation ---
function showScreen(screenId) {
    // Hide all screens
    document.querySelectorAll('.screen').forEach(s => {
        s.classList.remove('active');
    });

    // Show target screen
    const target = document.getElementById(screenId);
    target.classList.add('active');

    // Refresh data on specific screens
    if (screenId === 'screen-balance') {
        document.getElementById('balance-display').textContent = formatCurrency(balance);
    }

    if (screenId === 'screen-statement') {
        renderStatement();
    }

    // Clear inputs when navigating to deposit/withdraw
    if (screenId === 'screen-deposit') {
        document.getElementById('deposit-amount').value = '';
        document.getElementById('deposit-error').textContent = '';
    }

    if (screenId === 'screen-withdraw') {
        document.getElementById('withdraw-amount').value = '';
        document.getElementById('withdraw-error').textContent = '';
    }

    // Clear change-pin inputs
    if (screenId === 'screen-changepin') {
        document.getElementById('current-pin').value = '';
        document.getElementById('new-pin').value = '';
        document.getElementById('confirm-pin').value = '';
        document.getElementById('changepin-error').textContent = '';
    }
}

// --- Quick Amount Setter ---
function setAmount(inputId, amount) {
    document.getElementById(inputId).value = amount;
}

// --- Deposit ---
function doDeposit() {
    const input = document.getElementById('deposit-amount');
    const errorEl = document.getElementById('deposit-error');
    const amount = parseFloat(input.value);

    if (!amount || amount <= 0) {
        errorEl.textContent = 'Please enter a valid amount.';
        return;
    }

    if (amount > 100000) {
        errorEl.textContent = 'Maximum deposit limit is ₹1,00,000.';
        return;
    }

    balance += amount;
    addTransaction('Deposit', amount);
    saveState();
    showSuccess('Deposit Successful!', `₹${amount.toLocaleString('en-IN')} has been deposited.\nNew Balance: ${formatCurrency(balance)}`);
}

// --- Withdraw ---
function doWithdraw() {
    const input = document.getElementById('withdraw-amount');
    const errorEl = document.getElementById('withdraw-error');
    const amount = parseFloat(input.value);

    if (!amount || amount <= 0) {
        errorEl.textContent = 'Please enter a valid amount.';
        return;
    }

    if (amount > balance) {
        errorEl.textContent = `Insufficient balance. Available: ${formatCurrency(balance)}`;
        return;
    }

    if (amount > 25000) {
        errorEl.textContent = 'Maximum withdrawal limit is ₹25,000.';
        return;
    }

    balance -= amount;
    addTransaction('Withdrawal', amount);
    saveState();
    showSuccess('Withdrawal Successful!', `₹${amount.toLocaleString('en-IN')} has been withdrawn.\nNew Balance: ${formatCurrency(balance)}`);
}

// --- Change PIN ---
function doChangePin() {
    const currentPinVal = document.getElementById('current-pin').value;
    const newPinVal = document.getElementById('new-pin').value;
    const confirmPinVal = document.getElementById('confirm-pin').value;
    const errorEl = document.getElementById('changepin-error');

    if (currentPinVal !== pin) {
        errorEl.textContent = 'Current PIN is incorrect.';
        return;
    }

    if (newPinVal.length !== 4 || !/^\d{4}$/.test(newPinVal)) {
        errorEl.textContent = 'New PIN must be exactly 4 digits.';
        return;
    }

    if (newPinVal !== confirmPinVal) {
        errorEl.textContent = 'New PIN and confirmation do not match.';
        return;
    }

    if (newPinVal === pin) {
        errorEl.textContent = 'New PIN must be different from current PIN.';
        return;
    }

    pin = newPinVal;
    saveState();
    updatePinHint();
    showSuccess('PIN Changed!', 'Your PIN has been updated successfully.\nPlease remember your new PIN.');
}

// --- Transaction History ---
function addTransaction(type, amount) {
    const now = new Date();
    transactions.unshift({
        type: type,
        amount: amount,
        date: now.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
        time: now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        balance: balance
    });

    // Keep only last 10 transactions
    if (transactions.length > 10) {
        transactions = transactions.slice(0, 10);
    }
}

function renderStatement() {
    const container = document.getElementById('statement-list');

    if (transactions.length === 0) {
        container.innerHTML = '<p class="no-transactions">No transactions yet.</p>';
        return;
    }

    // Show last 5
    const recent = transactions.slice(0, 5);
    container.innerHTML = recent.map(tx => {
        const isDeposit = tx.type === 'Deposit';
        const typeClass = isDeposit ? 'deposit' : 'withdraw';
        const amountClass = isDeposit ? 'credit' : 'debit';
        const sign = isDeposit ? '+' : '-';

        return `
            <div class="statement-item ${typeClass}">
                <div class="statement-info">
                    <span class="statement-type">${tx.type}</span>
                    <span class="statement-date">${tx.date} • ${tx.time}</span>
                </div>
                <span class="statement-amount ${amountClass}">${sign} ₹${tx.amount.toLocaleString('en-IN')}</span>
            </div>
        `;
    }).join('');
}

// --- Success Screen ---
function showSuccess(title, message) {
    document.getElementById('success-title').textContent = title;
    document.getElementById('success-message').textContent = message;
    showScreen('screen-success');
}

// --- Logout ---
function logout() {
    enteredPin = '';
    updateDots();
    document.getElementById('login-error').textContent = '';

    // Re-enable keypad in case it was locked
    document.querySelectorAll('.key').forEach(k => k.disabled = false);
    attempts = 0;

    showScreen('screen-login');
}

// --- Utility ---
function formatCurrency(amount) {
    return '₹' + amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// --- Dynamic PIN Hint visibility ---
function updatePinHint() {
    const hintEl = document.querySelector('.hint-text');
    if (hintEl) {
        hintEl.style.display = (pin === DEFAULTS.pin) ? 'block' : 'none';
    }
}
