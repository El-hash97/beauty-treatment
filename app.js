class PosSystem {
    constructor() {
        this.APP_KEY = 'sks_pos_pro_full_v1';

        this.defaultData = {
            users: [
                {
                    id: 1,
                    username: 'christy',
                    password: '6969',
                    name: 'Christy',
                    role: 'owner'
                }
            ],
            members: [],
            transactions: [],
            categories: [
                'Basic Treatment',
                'Acne Treatment',
                'Brightening Treatment',
                'Advanced Treatment',
                'Premium Treatment',
                'Refreshing Treatment'
            ],
            treatments: [
                { id: 1, name: 'Facial Basic', price: 85000, category: 'Basic Treatment', description: 'Perawatan wajah dasar untuk membersihkan kulit' },
                { id: 2, name: 'Facial Whitening', price: 139000, category: 'Basic Treatment', description: 'Perawatan untuk mencerahkan kulit wajah' },
                { id: 3, name: 'Facial Acne', price: 139000, category: 'Acne Treatment', description: 'Perawatan khusus untuk kulit berjerawat' },
                { id: 4, name: 'Facial Detox', price: 159000, category: 'Basic Treatment', description: 'Perawatan detoksifikasi untuk kulit' },
                { id: 5, name: 'Facial Oxy Peel Acne', price: 150000, category: 'Acne Treatment', description: 'Perawatan oksigen untuk kulit berjerawat' },
                { id: 6, name: 'Facial Bright Maxi', price: 150000, category: 'Brightening Treatment', description: 'Perawatan maksimal untuk mencerahkan kulit' },
                { id: 7, name: 'Facial RF', price: 199000, category: 'Advanced Treatment', description: 'Perawatan radiofrequency untuk kulit' },
                { id: 8, name: 'Facial IPL', price: 245000, category: 'Advanced Treatment', description: 'Intense Pulsed Light therapy' }
            ],
            discountPresets: [
                { id: 1, name: 'Member Discount', type: 'percentage', value: 10, description: 'Regular member discount' },
                { id: 2, name: 'Holiday Special', type: 'fixed', value: 50000, description: 'Holiday special discount' }
            ],
            storeInfo: {
                name: 'SKS Beauty Treatment',
                phone: '089-676869-624',
                address: 'Jl. Raya Bogor km.19 no.14\n14 Kramatjati jakarta timur',
                instagram: '@sksbeautytreatment'
            }
        };

        this.data = this.loadData();
        this.currentUser = null;
        this.currentCategoryFilter = 'all';
        this.cart = [];
        this.currentDiscount = null;

        this.currentEditingTreatmentId = null;
        this.currentEditingUserId = null;
        this.currentEditingTransactionId = null;
        this.currentEditingDiscountPresetId = null;

        this.editTransactionItems = [];

        this.init();
    }

    byId(id) {
        return document.getElementById(id);
    }

    qs(selector) {
        return document.querySelector(selector);
    }

    qsa(selector) {
        return Array.from(document.querySelectorAll(selector));
    }

    loadData() {
        try {
            const raw = localStorage.getItem(this.APP_KEY);
            if (!raw) {
                return JSON.parse(JSON.stringify(this.defaultData));
            }

            const parsed = JSON.parse(raw);

            return {
                users: Array.isArray(parsed.users) && parsed.users.length ? parsed.users : JSON.parse(JSON.stringify(this.defaultData.users)),
                members: Array.isArray(parsed.members) ? parsed.members : [],
                transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
                categories: Array.isArray(parsed.categories) && parsed.categories.length ? parsed.categories : JSON.parse(JSON.stringify(this.defaultData.categories)),
                treatments: Array.isArray(parsed.treatments) && parsed.treatments.length ? parsed.treatments : JSON.parse(JSON.stringify(this.defaultData.treatments)),
                discountPresets: Array.isArray(parsed.discountPresets) ? parsed.discountPresets : JSON.parse(JSON.stringify(this.defaultData.discountPresets)),
                storeInfo: parsed.storeInfo || JSON.parse(JSON.stringify(this.defaultData.storeInfo))
            };
        } catch (error) {
            console.error('Gagal load data:', error);
            return JSON.parse(JSON.stringify(this.defaultData));
        }
    }

    saveData() {
        localStorage.setItem(this.APP_KEY, JSON.stringify(this.data));
    }

    init() {
        this.bindEvents();
        this.showLoginScreen();
        this.loadStoreInfoToForm();
        this.renderAll();
        this.toggleMemberField();
        this.toggleBankField();
        this.toggleEditBankField();
    }

    bindEvents() {
        this.byId('loginForm')?.addEventListener('submit', (e) => this.handleLogin(e));
        this.byId('logoutBtn')?.addEventListener('click', (e) => {
            e.preventDefault();
            this.logout();
        });

        this.qsa('.nav-link[data-section]').forEach((link) => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                this.switchSection(link.dataset.section);
            });
        });

        this.byId('customerType')?.addEventListener('change', () => this.toggleMemberField());
        this.byId('memberId')?.addEventListener('input', (e) => this.autoFillMemberById(e.target.value.trim()));
        this.byId('paymentMethod')?.addEventListener('change', () => this.toggleBankField());

        this.byId('checkoutBtn')?.addEventListener('click', () => this.checkout());
        this.byId('cancelPosTransactionBtn')?.addEventListener('click', () => this.resetPosForm());

        this.byId('applyDiscountBtn')?.addEventListener('click', () => this.applyCustomDiscount());
        this.byId('clearDiscountBtn')?.addEventListener('click', () => this.clearDiscount());

        this.byId('printReceiptBtn')?.addEventListener('click', () => this.printReceipt());
        this.byId('closeReceiptBtn')?.addEventListener('click', () => {
            this.hideModal('receiptModal');
            this.switchSection('pos');
        });

        this.byId('exportBtn')?.addEventListener('click', () => this.exportTransactionsToExcel());
        this.byId('exportMembersBtn')?.addEventListener('click', () => this.exportMembersToExcel());

        this.byId('addTreatmentBtn')?.addEventListener('click', () => this.openTreatmentModal());
        this.byId('saveTreatmentBtn')?.addEventListener('click', () => this.saveTreatment());
        this.byId('cancelTreatmentBtn')?.addEventListener('click', () => this.hideModal('treatmentModal'));
        this.byId('toggleNewCategoryBtn')?.addEventListener('click', () => this.toggleNewCategoryField());

        this.byId('addUserBtn')?.addEventListener('click', () => this.openUserModal());
        this.byId('saveUserBtn')?.addEventListener('click', () => this.saveUser());
        this.byId('cancelUserBtn')?.addEventListener('click', () => this.hideModal('userModal'));

        this.byId('saveTransactionBtn')?.addEventListener('click', () => this.saveTransactionEdit());
        this.byId('cancelTransactionBtn')?.addEventListener('click', () => this.hideModal('transactionModal'));
        this.byId('addTransactionItemBtn')?.addEventListener('click', () => this.addEditTransactionItem());
        this.byId('editPaymentMethod')?.addEventListener('change', () => this.toggleEditBankField());

        this.byId('addDiscountPresetBtn')?.addEventListener('click', () => this.openDiscountPresetModal());
        this.byId('savePresetBtn')?.addEventListener('click', () => this.saveDiscountPreset());
        this.byId('cancelPresetBtn')?.addEventListener('click', () => this.hideModal('discountPresetModal'));

        this.byId('storeInfoForm')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveStoreInfo();
        });

        this.byId('confirmCancelBtn')?.addEventListener('click', () => this.hideModal('confirmModal'));

        this.qsa('.modal-close').forEach((btn) => {
            btn.addEventListener('click', () => {
                const modal = btn.closest('.modal');
                if (modal) modal.classList.add('hidden');
            });
        });
    }

    showLoginScreen() {
        this.byId('loginScreen')?.classList.remove('hidden');
        this.byId('mainApp')?.classList.add('hidden');
    }

    handleLogin(e) {
        e.preventDefault();

        const username = (this.byId('username')?.value || '').trim();
        const password = (this.byId('password')?.value || '').trim();

        const user = this.data.users.find(
            (u) => u.username === username && u.password === password
        );

        if (!user) {
            alert('Username atau password salah!');
            return;
        }

        this.currentUser = user;

        this.byId('loginScreen')?.classList.add('hidden');
        this.byId('mainApp')?.classList.remove('hidden');

        if (this.byId('currentUserName')) this.byId('currentUserName').textContent = user.name;
        if (this.byId('currentUserRole')) this.byId('currentUserRole').textContent = user.role || '';

        this.applyRoleVisibility();
        this.switchSection('dashboard');
    }

    logout() {
        this.currentUser = null;
        this.byId('loginForm')?.reset();
        this.byId('mainApp')?.classList.add('hidden');
        this.byId('loginScreen')?.classList.remove('hidden');
    }

    applyRoleVisibility() {
        const isOwner = this.currentUser?.role === 'owner';
        this.qsa('.owner-only').forEach((el) => {
            if (isOwner) el.classList.remove('hidden');
            else el.classList.add('hidden');
        });

        if (isOwner) this.byId('discountSection')?.classList.remove('hidden');
        else this.byId('discountSection')?.classList.add('hidden');
    }

    switchSection(section) {
        this.qsa('.content-section').forEach((el) => el.classList.remove('active'));
        this.byId(`${section}Section`)?.classList.add('active');

        this.qsa('.nav-link').forEach((el) => el.classList.remove('active'));
        this.qs(`.nav-link[data-section="${section}"]`)?.classList.add('active');

        if (section === 'dashboard') this.renderDashboard();
        if (section === 'pos') {
            this.renderCategoryFilters();
            this.renderTreatmentsGrid();
            this.renderCart();
            this.renderDiscountPresetButtons();
        }
        if (section === 'treatments') this.renderTreatmentsTable();
        if (section === 'users') this.renderUsersTable();
        if (section === 'members') this.renderMembersTable();
        if (section === 'transactions') this.renderTransactionsTable();
        if (section === 'settings') {
            this.loadStoreInfoToForm();
            this.renderDiscountPresetList();
        }
    }

    renderAll() {
        this.renderDashboard();
        this.renderCategoryFilters();
        this.renderTreatmentsGrid();
        this.renderCart();
        this.renderTreatmentsTable();
        this.renderUsersTable();
        this.renderMembersTable();
        this.renderTransactionsTable();
        this.renderDiscountPresetButtons();
        this.renderDiscountPresetList();
    }

    renderDashboard() {
        const today = new Date().toDateString();
        const todayTransactions = this.data.transactions.filter(
            (t) => new Date(t.date).toDateString() === today
        );
        const todaySales = todayTransactions.reduce((sum, t) => sum + Number(t.total || 0), 0);

        if (this.byId('todaySales')) this.byId('todaySales').textContent = this.formatCurrency(todaySales);
        if (this.byId('todayTransactions')) this.byId('todayTransactions').textContent = String(todayTransactions.length);
        if (this.byId('totalTreatments')) this.byId('totalTreatments').textContent = String(this.data.treatments.length);
    }

    toggleMemberField() {
        const customerType = this.byId('customerType')?.value || 'non_member';
        const group = this.byId('memberIdGroup');
        const input = this.byId('memberId');

        if (!group) return;

        if (customerType === 'member') {
            group.classList.remove('hidden');
        } else {
            group.classList.add('hidden');
            if (input) input.value = '';
        }
    }

    toggleBankField() {
        const paymentMethod = this.byId('paymentMethod')?.value || 'cash';
        const group = this.byId('bankNameGroup');
        const input = this.byId('bankName');

        if (!group) return;

        if (paymentMethod === 'transfer') {
            group.classList.remove('hidden');
        } else {
            group.classList.add('hidden');
            if (input) input.value = '';
        }
    }

    toggleEditBankField() {
        const method = this.byId('editPaymentMethod')?.value || 'cash';
        const group = this.byId('editBankNameGroup');
        const input = this.byId('editBankName');

        if (!group) return;

        if (method === 'transfer') {
            group.classList.remove('hidden');
        } else {
            group.classList.add('hidden');
            if (input) input.value = '';
        }
    }

    autoFillMemberById(memberId) {
        if (!memberId) return;

        const member = this.data.members.find(
            (m) => (m.memberId || '').toLowerCase() === memberId.toLowerCase()
        );

        if (!member) return;

        const customerName = this.byId('customerName');
        const customerPhone = this.byId('customerPhone');

        if (customerName && !customerName.value.trim()) customerName.value = member.name || '';
        if (customerPhone && !customerPhone.value.trim()) customerPhone.value = member.phone || '';
    }

    renderCategoryFilters() {
        const container = this.byId('categoryFilters');
        if (!container) return;

        container.innerHTML = '';
        const categories = ['all', ...this.data.categories];

        categories.forEach((category) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `filter-btn ${this.currentCategoryFilter === category ? 'active' : ''}`;
            btn.textContent = category === 'all' ? 'Semua' : category;
            btn.addEventListener('click', () => {
                this.currentCategoryFilter = category;
                this.renderCategoryFilters();
                this.renderTreatmentsGrid();
            });
            container.appendChild(btn);
        });
    }

    renderTreatmentsGrid() {
        const grid = this.byId('treatmentsGrid');
        if (!grid) return;

        const list = this.currentCategoryFilter === 'all'
            ? this.data.treatments
            : this.data.treatments.filter((t) => t.category === this.currentCategoryFilter);

        grid.innerHTML = '';

        list.forEach((treatment) => {
            const card = document.createElement('div');
            card.className = 'treatment-card';
            card.innerHTML = `
                <div class="treatment-name">${treatment.name}</div>
                <div class="treatment-price">${this.formatCurrency(treatment.price)}</div>
            `;
            card.addEventListener('click', () => this.addToCart(treatment));
            grid.appendChild(card);
        });
    }

    addToCart(treatment) {
        const found = this.cart.find((item) => item.id === treatment.id);
        if (found) found.quantity += 1;
        else this.cart.push({ ...treatment, quantity: 1 });
        this.renderCart();
    }

    changeCartQuantity(id, delta) {
        const item = this.cart.find((c) => c.id === id);
        if (!item) return;

        item.quantity += delta;
        if (item.quantity <= 0) {
            this.cart = this.cart.filter((c) => c.id !== id);
        }

        this.renderCart();
    }

    removeFromCart(id) {
        this.cart = this.cart.filter((c) => c.id !== id);
        this.renderCart();
    }

    getCartSubtotal() {
        return this.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    }

    getDiscountAmount(subtotal) {
        if (!this.currentDiscount) return 0;
        if (this.currentDiscount.type === 'percentage') {
            return subtotal * (this.currentDiscount.value / 100);
        }
        return Number(this.currentDiscount.value || 0);
    }

    renderCart() {
        const cartItems = this.byId('cartItems');
        if (cartItems) {
            cartItems.innerHTML = '';

            this.cart.forEach((item) => {
                const row = document.createElement('div');
                row.className = 'cart-item';
                row.innerHTML = `
                    <div class="item-info">
                        <div>${item.name}</div>
                        <div class="treatment-price">${this.formatCurrency(item.price)}</div>
                    </div>
                    <div class="qty-controls">
                        <button type="button" class="btn btn--outline btn--sm">-</button>
                        <span>${item.quantity}</span>
                        <button type="button" class="btn btn--outline btn--sm">+</button>
                        <button type="button" class="btn-icon">&times;</button>
                    </div>
                `;

                const buttons = row.querySelectorAll('button');
                buttons[0].addEventListener('click', () => this.changeCartQuantity(item.id, -1));
                buttons[1].addEventListener('click', () => this.changeCartQuantity(item.id, 1));
                buttons[2].addEventListener('click', () => this.removeFromCart(item.id));

                cartItems.appendChild(row);
            });
        }

        const subtotal = this.getCartSubtotal();
        const discount = this.getDiscountAmount(subtotal);
        const total = Math.max(0, subtotal - discount);

        if (this.byId('cartSubtotal')) this.byId('cartSubtotal').textContent = this.formatCurrency(subtotal);
        if (this.byId('cartTotal')) this.byId('cartTotal').textContent = this.formatCurrency(total);

        const discountLine = this.byId('discountLine');
        const discountAmountEl = this.byId('discountAmount');

        if (discountLine && discountAmountEl) {
            if (discount > 0) {
                discountLine.classList.remove('hidden');
                discountAmountEl.textContent = `- ${this.formatCurrency(discount)}`;
            } else {
                discountLine.classList.add('hidden');
                discountAmountEl.textContent = '- Rp 0';
            }
        }
    }

    renderDiscountPresetButtons() {
        const container = this.byId('discountPresets');
        if (!container) return;

        container.innerHTML = '';

        this.data.discountPresets.forEach((preset) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'btn btn--outline btn--sm';
            btn.textContent = preset.name;
            btn.addEventListener('click', () => {
                this.currentDiscount = {
                    type: preset.type,
                    value: preset.value,
                    reason: preset.name
                };
                this.byId('clearDiscountBtn')?.classList.remove('hidden');
                this.renderCart();
            });
            container.appendChild(btn);
        });
    }

    renderDiscountPresetList() {
        const container = this.byId('discountPresetsList');
        if (!container) return;

        container.innerHTML = '';

        this.data.discountPresets.forEach((preset) => {
            const row = document.createElement('div');
            row.className = 'flex justify-between items-center py-8';
            row.innerHTML = `
                <div>
                    <strong>${preset.name}</strong><br>
                    <small>${preset.description || ''}</small><br>
                    <small>${preset.type === 'percentage' ? `${preset.value}%` : this.formatCurrency(preset.value)}</small>
                </div>
                <div class="action-buttons">
                    <button type="button" class="btn btn--outline btn--sm">Edit</button>
                    <button type="button" class="btn btn--outline btn--sm">Hapus</button>
                </div>
            `;

            const buttons = row.querySelectorAll('button');
            buttons[0].addEventListener('click', () => this.openDiscountPresetModal(preset.id));
            buttons[1].addEventListener('click', () => this.confirmDelete('Hapus Preset', `Hapus preset "${preset.name}"?`, () => {
                this.data.discountPresets = this.data.discountPresets.filter((p) => p.id !== preset.id);
                this.saveData();
                this.renderDiscountPresetButtons();
                this.renderDiscountPresetList();
            }));

            container.appendChild(row);
        });
    }

    applyCustomDiscount() {
        const type = document.querySelector('input[name="discountType"]:checked')?.value || 'percentage';
        const value = parseFloat(this.byId('discountValue')?.value || '0');
        const reason = (this.byId('discountReason')?.value || '').trim() || 'Custom Discount';

        if (!value || value <= 0) {
            alert('Nilai diskon tidak valid.');
            return;
        }

        this.currentDiscount = { type, value, reason };
        this.byId('clearDiscountBtn')?.classList.remove('hidden');
        this.renderCart();
    }

    clearDiscount() {
        this.currentDiscount = null;
        if (this.byId('discountValue')) this.byId('discountValue').value = '';
        if (this.byId('discountReason')) this.byId('discountReason').value = '';
        this.byId('clearDiscountBtn')?.classList.add('hidden');
        this.renderCart();
    }

    checkout() {
        const customerType = this.byId('customerType')?.value || 'non_member';
        const memberId = (this.byId('memberId')?.value || '').trim();
        const customerName = (this.byId('customerName')?.value || '').trim();
        const customerPhone = (this.byId('customerPhone')?.value || '').trim();
        const paymentMethod = this.byId('paymentMethod')?.value || 'cash';
        const bankName = (this.byId('bankName')?.value || '').trim();

        if (this.cart.length === 0) {
            alert('Keranjang kosong.');
            return;
        }

        if (!customerName) {
            alert('Nama pelanggan wajib diisi.');
            return;
        }

        if (!customerPhone) {
            alert('No. telepon wajib diisi.');
            return;
        }

        if (customerType === 'member' && !memberId) {
            alert('ID Member wajib diisi.');
            return;
        }

        if (paymentMethod === 'transfer' && !bankName) {
            alert('Nama bank wajib diisi.');
            return;
        }

        const subtotal = this.getCartSubtotal();
        const discountAmount = this.getDiscountAmount(subtotal);
        const total = Math.max(0, subtotal - discountAmount);

        const trx = {
            id: Date.now(),
            date: new Date().toISOString(),
            customerType,
            memberId: customerType === 'member' ? memberId : '',
            customerName,
            customerPhone,
            items: this.cart.map((c) => ({ ...c })),
            subtotal,
            discount: this.currentDiscount ? { ...this.currentDiscount, amount: discountAmount } : null,
            total,
            paymentMethod,
            bankName,
            cashier: this.currentUser?.name || 'Kasir'
        };

        this.data.transactions.push(trx);

        if (customerType === 'member' && memberId) {
            const member = this.data.members.find(
                (m) => (m.memberId || '').toLowerCase() === memberId.toLowerCase()
            );

            if (member) {
                member.name = customerName;
                member.phone = customerPhone;
                member.totalTransactions = (member.totalTransactions || 0) + 1;
            } else {
                this.data.members.push({
                    memberId,
                    name: customerName,
                    phone: customerPhone,
                    totalTransactions: 1
                });
            }
        }

        this.saveData();
        this.renderDashboard();
        this.renderMembersTable();
        this.renderTransactionsTable();

        this.showReceipt(trx);

        this.cart = [];
        this.currentDiscount = null;
        this.renderCart();

        setTimeout(() => this.printReceipt(), 300);
    }

    showReceipt(trx) {
        const receiptContent = this.byId('receiptContent');
        if (!receiptContent) return;

        const itemsHtml = trx.items.map((item) => `
            <div class="receipt-item">
                <div class="receipt-item-name">${item.name}</div>
                <div class="receipt-item-line">
                    <span>${item.quantity} x ${this.formatCurrency(item.price)}</span>
                    <span>${this.formatCurrency(item.price * item.quantity)}</span>
                </div>
            </div>
        `).join('');

        receiptContent.innerHTML = `
            <div class="receipt-print-area">
                <div class="receipt-center">
                    <img src="SKS.png" class="receipt-logo" alt="Logo">
                    <div class="receipt-store-name">${this.data.storeInfo.name}</div>
                    <div>${(this.data.storeInfo.address || '').replace(/\n/g, '<br>')}</div>
                    <div>${this.data.storeInfo.phone || ''}</div>
                    <div>${this.data.storeInfo.instagram || ''}</div>
                </div>

                <div class="receipt-divider"></div>

                <div class="receipt-meta">
                    <div><strong>Tanggal:</strong> ${new Date(trx.date).toLocaleString('id-ID')}</div>
                    <div><strong>Pelanggan:</strong> ${trx.customerName}</div>
                    <div><strong>Telepon:</strong> ${trx.customerPhone}</div>
                    ${trx.memberId ? `<div><strong>ID Member:</strong> ${trx.memberId}</div>` : ''}
                    <div><strong>Pembayaran:</strong> ${trx.paymentMethod}${trx.bankName ? ` (${trx.bankName})` : ''}</div>
                    <div><strong>Kasir:</strong> ${trx.cashier}</div>
                </div>

                <div class="receipt-divider"></div>

                <div class="receipt-items">${itemsHtml}</div>

                <div class="receipt-divider"></div>

                <div class="receipt-row">
                    <span>Subtotal</span>
                    <span>${this.formatCurrency(trx.subtotal)}</span>
                </div>
                ${trx.discount ? `
                    <div class="receipt-row">
                        <span>Diskon</span>
                        <span>- ${this.formatCurrency(trx.discount.amount)}</span>
                    </div>
                ` : ''}
                <div class="receipt-row receipt-total">
                    <span>TOTAL</span>
                    <span>${this.formatCurrency(trx.total)}</span>
                </div>
            </div>
        `;

        this.showModal('receiptModal');
    }

    printReceipt() {
        const content = this.byId('receiptContent');
        if (!content) return;

        const html = content.innerHTML;
        const w = window.open('', '', 'width=400,height=700');

        if (!w) {
            alert('Popup print diblokir browser.');
            return;
        }

        w.document.write(`
            <html>
                <head>
                    <title>Print Struk</title>
                    <style>
                        body { font-family: Arial, sans-serif; font-size: 12px; padding: 10px; }
                        .receipt-center { text-align: center; }
                        .receipt-logo { max-width: 90px; display: block; margin: 0 auto 8px; }
                        .receipt-store-name { font-size: 16px; font-weight: 700; }
                        .receipt-divider { border-top: 1px dashed #000; margin: 10px 0; }
                        .receipt-item { margin-bottom: 8px; }
                        .receipt-item-line, .receipt-row { display: flex; justify-content: space-between; gap: 10px; }
                    </style>
                </head>
                <body>${html}</body>
            </html>
        `);
        w.document.close();

        const done = () => {
            this.hideModal('receiptModal');
            this.resetPosForm();
            this.switchSection('pos');
            try { w.close(); } catch (e) {}
        };

        w.onafterprint = done;

        setTimeout(() => {
            w.focus();
            w.print();
            setTimeout(done, 1000);
        }, 300);
    }

    resetPosForm() {
        ['memberId', 'customerName', 'customerPhone', 'bankName', 'discountValue', 'discountReason'].forEach((id) => {
            const el = this.byId(id);
            if (el) el.value = '';
        });

        if (this.byId('customerType')) this.byId('customerType').value = 'non_member';
        if (this.byId('paymentMethod')) this.byId('paymentMethod').value = 'cash';

        this.currentDiscount = null;
        this.byId('clearDiscountBtn')?.classList.add('hidden');

        this.toggleMemberField();
        this.toggleBankField();
    }

    renderTreatmentsTable() {
        const tbody = this.byId('treatmentsTable');
        if (!tbody) return;

        tbody.innerHTML = '';

        this.data.treatments.forEach((t) => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${t.name}</td>
                <td>${t.category}</td>
                <td>${this.formatCurrency(t.price)}</td>
                <td class="action-buttons">
                    <button type="button" class="btn btn--outline btn--sm">Edit</button>
                    <button type="button" class="btn btn--outline btn--sm">Hapus</button>
                </td>
            `;

            const buttons = row.querySelectorAll('button');
            buttons[0].addEventListener('click', () => this.openTreatmentModal(t.id));
            buttons[1].addEventListener('click', () => this.confirmDelete('Hapus Treatment', `Hapus "${t.name}"?`, () => {
                this.data.treatments = this.data.treatments.filter((x) => x.id !== t.id);
                this.saveData();
                this.renderTreatmentsTable();
                this.renderTreatmentsGrid();
                this.renderDashboard();
            }));

            tbody.appendChild(row);
        });
    }

    openTreatmentModal(id = null) {
        this.currentEditingTreatmentId = id;

        const title = this.byId('treatmentModalTitle');
        const name = this.byId('treatmentName');
        const category = this.byId('treatmentCategory');
        const price = this.byId('treatmentPrice');
        const desc = this.byId('treatmentDescription');
        const newCategory = this.byId('newCategoryName');

        if (title) title.textContent = id ? 'Edit Treatment' : 'Tambah Treatment';

        if (category) {
            category.innerHTML = '<option value="">Pilih Kategori</option>';
            this.data.categories.forEach((c) => {
                const option = document.createElement('option');
                option.value = c;
                option.textContent = c;
                category.appendChild(option);
            });
        }

        this.toggleNewCategoryField(false);

        if (id) {
            const item = this.data.treatments.find((t) => t.id === id);
            if (!item) return;
            if (name) name.value = item.name;
            if (category) category.value = item.category;
            if (price) price.value = item.price;
            if (desc) desc.value = item.description || '';
            if (newCategory) newCategory.value = '';
        } else {
            this.byId('treatmentForm')?.reset();
            if (newCategory) newCategory.value = '';
        }

        this.showModal('treatmentModal');
    }

    toggleNewCategoryField(force = null) {
        const group = this.byId('newCategoryGroup');
        const btn = this.byId('toggleNewCategoryBtn');
        const input = this.byId('newCategoryName');
        if (!group || !btn || !input) return;

        const shouldShow = force !== null ? force : group.classList.contains('hidden');

        if (shouldShow) {
            group.classList.remove('hidden');
            btn.textContent = 'Batal Kategori Baru';
        } else {
            group.classList.add('hidden');
            input.value = '';
            btn.textContent = '+ Tambah Kategori';
        }
    }

    saveTreatment() {
        const name = (this.byId('treatmentName')?.value || '').trim();
        let category = this.byId('treatmentCategory')?.value || '';
        const newCategory = (this.byId('newCategoryName')?.value || '').trim();
        const price = parseFloat(this.byId('treatmentPrice')?.value || '0');
        const description = this.byId('treatmentDescription')?.value || '';

        const addingNewCategory = !this.byId('newCategoryGroup')?.classList.contains('hidden');

        if (!name) {
            alert('Nama treatment wajib diisi.');
            return;
        }

        if (addingNewCategory && newCategory) {
            category = newCategory;
        }

        if (!category) {
            alert('Kategori wajib diisi.');
            return;
        }

        if (!price || price <= 0) {
            alert('Harga tidak valid.');
            return;
        }

        const existsCategory = this.data.categories.some(
            (c) => c.toLowerCase() === category.toLowerCase()
        );

        if (!existsCategory) {
            this.data.categories.push(category);
            this.data.categories.sort((a, b) => a.localeCompare(b, 'id'));
        }

        if (this.currentEditingTreatmentId) {
            const idx = this.data.treatments.findIndex((t) => t.id === this.currentEditingTreatmentId);
            if (idx !== -1) {
                this.data.treatments[idx] = {
                    ...this.data.treatments[idx],
                    name,
                    category,
                    price,
                    description
                };
            }
        } else {
            this.data.treatments.push({
                id: Date.now(),
                name,
                category,
                price,
                description
            });
        }

        this.saveData();
        this.hideModal('treatmentModal');
        this.renderTreatmentsTable();
        this.renderTreatmentsGrid();
        this.renderCategoryFilters();
        this.renderDashboard();
    }

    renderUsersTable() {
        const tbody = this.byId('usersTable');
        if (!tbody) return;

        tbody.innerHTML = '';

        this.data.users.forEach((u) => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${u.name || '-'}</td>
                <td>${u.username}</td>
                <td>${u.role || '-'}</td>
                <td class="action-buttons">
                    <button type="button" class="btn btn--outline btn--sm">Edit</button>
                    <button type="button" class="btn btn--outline btn--sm">Hapus</button>
                </td>
            `;

            const buttons = row.querySelectorAll('button');
            buttons[0].addEventListener('click', () => this.openUserModal(u.id));
            buttons[1].addEventListener('click', () => {
                if (u.username === 'christy') {
                    alert('User utama tidak bisa dihapus.');
                    return;
                }

                this.confirmDelete('Hapus User', `Hapus user "${u.username}"?`, () => {
                    this.data.users = this.data.users.filter((x) => x.id !== u.id);
                    this.saveData();
                    this.renderUsersTable();
                });
            });

            tbody.appendChild(row);
        });
    }

    openUserModal(id = null) {
        this.currentEditingUserId = id;
        if (this.byId('userModalTitle')) {
            this.byId('userModalTitle').textContent = id ? 'Edit User' : 'Tambah User';
        }

        if (id) {
            const user = this.data.users.find((u) => u.id === id);
            if (!user) return;

            if (this.byId('userName')) this.byId('userName').value = user.name || '';
            if (this.byId('userUsername')) this.byId('userUsername').value = user.username || '';
            if (this.byId('userPassword')) this.byId('userPassword').value = '';
            if (this.byId('userRole')) this.byId('userRole').value = user.role || 'kasir';
        } else {
            this.byId('userForm')?.reset();
        }

        this.showModal('userModal');
    }

    saveUser() {
        const name = (this.byId('userName')?.value || '').trim();
        const username = (this.byId('userUsername')?.value || '').trim();
        const password = this.byId('userPassword')?.value || '';
        const role = this.byId('userRole')?.value || '';

        if (!name || !username || !role) {
            alert('Semua field wajib diisi.');
            return;
        }

        if (!this.currentEditingUserId && !password) {
            alert('Password wajib diisi.');
            return;
        }

        const duplicate = this.data.users.find(
            (u) => u.username.toLowerCase() === username.toLowerCase() && u.id !== this.currentEditingUserId
        );

        if (duplicate) {
            alert('Username sudah digunakan.');
            return;
        }

        if (this.currentEditingUserId) {
            const idx = this.data.users.findIndex((u) => u.id === this.currentEditingUserId);
            if (idx !== -1) {
                this.data.users[idx] = {
                    ...this.data.users[idx],
                    name,
                    username,
                    role,
                    password: password || this.data.users[idx].password
                };
            }
        } else {
            this.data.users.push({
                id: Date.now(),
                name,
                username,
                password,
                role
            });
        }

        this.saveData();
        this.hideModal('userModal');
        this.renderUsersTable();
    }

    renderMembersTable() {
        const tbody = this.byId('membersTable');
        if (!tbody) return;

        tbody.innerHTML = '';

        this.data.members.forEach((m, index) => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${m.memberId}</td>
                <td>${m.name}</td>
                <td>${m.phone}</td>
                <td>${m.totalTransactions || 0}</td>
                <td class="action-buttons">
                    <button type="button" class="btn btn--outline btn--sm">Edit</button>
                    <button type="button" class="btn btn--outline btn--sm">Hapus</button>
                </td>
            `;

            const buttons = row.querySelectorAll('button');
            buttons[0].addEventListener('click', () => this.editMember(index));
            buttons[1].addEventListener('click', () => this.confirmDelete('Hapus Member', `Hapus member "${m.name}"?`, () => {
                this.data.members.splice(index, 1);
                this.saveData();
                this.renderMembersTable();
            }));

            tbody.appendChild(row);
        });
    }

    editMember(index) {
        const member = this.data.members[index];
        if (!member) return;

        const newId = prompt('Edit ID Member', member.memberId);
        if (newId === null) return;

        const newName = prompt('Edit Nama Member', member.name);
        if (newName === null) return;

        const newPhone = prompt('Edit No. Telepon', member.phone);
        if (newPhone === null) return;

        member.memberId = newId.trim();
        member.name = newName.trim();
        member.phone = newPhone.trim();

        this.data.transactions.forEach((trx) => {
            if ((trx.memberId || '').toLowerCase() === (member.memberId || '').toLowerCase()) {
                trx.customerName = member.name;
                trx.customerPhone = member.phone;
            }
        });

        this.saveData();
        this.renderMembersTable();
        this.renderTransactionsTable();
    }

    renderTransactionsTable() {
        const tbody = this.byId('transactionsTable');
        if (!tbody) return;

        tbody.innerHTML = '';

        this.data.transactions.forEach((trx) => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${new Date(trx.date).toLocaleDateString('id-ID')}</td>
                <td>${trx.customerType === 'member' ? 'Member' : 'Non Member'}</td>
                <td>${trx.memberId || '-'}</td>
                <td>${trx.customerName}</td>
                <td>${(trx.items || []).map((i) => `${i.name} (${i.quantity}x)`).join(', ')}</td>
                <td>${this.formatCurrency(trx.subtotal || 0)}</td>
                <td>${trx.discount ? this.formatCurrency(trx.discount.amount) : '-'}</td>
                <td>${this.formatCurrency(trx.total || 0)}</td>
                <td>${trx.paymentMethod}${trx.bankName ? ` (${trx.bankName})` : ''}</td>
                <td class="action-buttons">
                    <button type="button" class="btn btn--outline btn--sm">Lihat</button>
                    <button type="button" class="btn btn--outline btn--sm">Edit</button>
                    <button type="button" class="btn btn--outline btn--sm">Hapus</button>
                </td>
            `;

            const buttons = row.querySelectorAll('button');
            buttons[0].addEventListener('click', () => this.showReceipt(trx));
            buttons[1].addEventListener('click', () => this.openTransactionModal(trx.id));
            buttons[2].addEventListener('click', () => this.confirmDelete('Hapus Transaksi', `Hapus transaksi "${trx.customerName}"?`, () => {
                this.data.transactions = this.data.transactions.filter((t) => t.id !== trx.id);
                this.saveData();
                this.renderDashboard();
                this.renderTransactionsTable();
            }));

            tbody.appendChild(row);
        });
    }

    openTransactionModal(id) {
        this.currentEditingTransactionId = id;
        const trx = this.data.transactions.find((t) => t.id === id);
        if (!trx) return;

        if (this.byId('editCustomerName')) this.byId('editCustomerName').value = trx.customerName || '';
        if (this.byId('editCustomerPhone')) this.byId('editCustomerPhone').value = trx.customerPhone || '';
        if (this.byId('editPaymentMethod')) this.byId('editPaymentMethod').value = trx.paymentMethod || 'cash';
        if (this.byId('editBankName')) this.byId('editBankName').value = trx.bankName || '';

        this.editTransactionItems = (trx.items || []).map((i) => ({ ...i }));
        this.toggleEditBankField();
        this.renderEditTransactionItems();
        this.recalculateEditTransactionTotals();

        this.showModal('transactionModal');
    }

    renderEditTransactionItems() {
        const container = this.byId('editTransactionItems');
        if (!container) return;

        container.innerHTML = '';

        this.editTransactionItems.forEach((item, index) => {
            const row = document.createElement('div');
            row.className = 'transaction-item';

            const select = document.createElement('select');
            select.className = 'form-control';

            this.data.treatments.forEach((t) => {
                const option = document.createElement('option');
                option.value = t.id;
                option.textContent = t.name;
                if (t.id === item.id) option.selected = true;
                select.appendChild(option);
            });

            select.addEventListener('change', (e) => {
                const treatment = this.data.treatments.find((t) => t.id === Number(e.target.value));
                if (!treatment) return;
                this.editTransactionItems[index] = {
                    ...treatment,
                    quantity: item.quantity || 1
                };
                this.recalculateEditTransactionTotals();
                this.renderEditTransactionItems();
            });

            const qty = document.createElement('input');
            qty.type = 'number';
            qty.min = '1';
            qty.className = 'form-control';
            qty.value = item.quantity || 1;
            qty.addEventListener('change', () => {
                const q = Math.max(1, Number(qty.value || 1));
                this.editTransactionItems[index].quantity = q;
                this.recalculateEditTransactionTotals();
            });

            const removeBtn = document.createElement('button');
            removeBtn.type = 'button';
            removeBtn.className = 'btn btn--outline btn--sm';
            removeBtn.textContent = 'Hapus';
            removeBtn.addEventListener('click', () => {
                this.editTransactionItems.splice(index, 1);
                this.renderEditTransactionItems();
                this.recalculateEditTransactionTotals();
            });

            row.append(select, qty, removeBtn);
            container.appendChild(row);
        });
    }

    addEditTransactionItem() {
        if (!this.data.treatments.length) return;

        const first = this.data.treatments[0];
        this.editTransactionItems.push({
            ...first,
            quantity: 1
        });

        this.renderEditTransactionItems();
        this.recalculateEditTransactionTotals();
    }

    recalculateEditTransactionTotals() {
        const subtotal = this.editTransactionItems.reduce(
            (sum, item) => sum + (Number(item.price || 0) * Number(item.quantity || 1)),
            0
        );

        if (this.byId('editSubtotal')) this.byId('editSubtotal').textContent = this.formatCurrency(subtotal);
        if (this.byId('editTotal')) this.byId('editTotal').textContent = this.formatCurrency(subtotal);
    }

    saveTransactionEdit() {
        const trx = this.data.transactions.find((t) => t.id === this.currentEditingTransactionId);
        if (!trx) return;

        const customerName = (this.byId('editCustomerName')?.value || '').trim();
        const customerPhone = (this.byId('editCustomerPhone')?.value || '').trim();
        const paymentMethod = this.byId('editPaymentMethod')?.value || 'cash';
        const bankName = (this.byId('editBankName')?.value || '').trim();

        if (!customerName || !customerPhone) {
            alert('Nama dan telepon wajib diisi.');
            return;
        }

        if (paymentMethod === 'transfer' && !bankName) {
            alert('Nama bank wajib diisi.');
            return;
        }

        trx.customerName = customerName;
        trx.customerPhone = customerPhone;
        trx.paymentMethod = paymentMethod;
        trx.bankName = paymentMethod === 'transfer' ? bankName : '';
        trx.items = this.editTransactionItems.map((i) => ({ ...i }));
        trx.subtotal = this.editTransactionItems.reduce(
            (sum, item) => sum + (Number(item.price || 0) * Number(item.quantity || 1)),
            0
        );
        trx.total = trx.subtotal;

        this.saveData();
        this.hideModal('transactionModal');
        this.renderTransactionsTable();
        this.renderDashboard();
    }

    openDiscountPresetModal(id = null) {
        this.currentEditingDiscountPresetId = id;

        if (this.byId('discountPresetModalTitle')) {
            this.byId('discountPresetModalTitle').textContent = id ? 'Edit Preset Diskon' : 'Tambah Preset Diskon';
        }

        if (id) {
            const preset = this.data.discountPresets.find((p) => p.id === id);
            if (!preset) return;

            if (this.byId('presetName')) this.byId('presetName').value = preset.name || '';
            if (this.byId('presetType')) this.byId('presetType').value = preset.type || 'percentage';
            if (this.byId('presetValue')) this.byId('presetValue').value = preset.value || '';
            if (this.byId('presetDescription')) this.byId('presetDescription').value = preset.description || '';
        } else {
            this.byId('discountPresetForm')?.reset();
        }

        this.showModal('discountPresetModal');
    }

    saveDiscountPreset() {
        const name = (this.byId('presetName')?.value || '').trim();
        const type = this.byId('presetType')?.value || 'percentage';
        const value = parseFloat(this.byId('presetValue')?.value || '0');
        const description = this.byId('presetDescription')?.value || '';

        if (!name || !value || value <= 0) {
            alert('Data preset diskon tidak valid.');
            return;
        }

        if (this.currentEditingDiscountPresetId) {
            const idx = this.data.discountPresets.findIndex((p) => p.id === this.currentEditingDiscountPresetId);
            if (idx !== -1) {
                this.data.discountPresets[idx] = {
                    ...this.data.discountPresets[idx],
                    name,
                    type,
                    value,
                    description
                };
            }
        } else {
            this.data.discountPresets.push({
                id: Date.now(),
                name,
                type,
                value,
                description
            });
        }

        this.saveData();
        this.hideModal('discountPresetModal');
        this.renderDiscountPresetButtons();
        this.renderDiscountPresetList();
    }

    loadStoreInfoToForm() {
        if (this.byId('storeName')) this.byId('storeName').value = this.data.storeInfo.name || '';
        if (this.byId('storePhone')) this.byId('storePhone').value = this.data.storeInfo.phone || '';
        if (this.byId('storeAddress')) this.byId('storeAddress').value = this.data.storeInfo.address || '';
        if (this.byId('storeInstagram')) this.byId('storeInstagram').value = this.data.storeInfo.instagram || '';
    }

    saveStoreInfo() {
        this.data.storeInfo = {
            name: this.byId('storeName')?.value || '',
            phone: this.byId('storePhone')?.value || '',
            address: this.byId('storeAddress')?.value || '',
            instagram: this.byId('storeInstagram')?.value || ''
        };

        this.saveData();
        alert('Informasi toko berhasil disimpan.');
    }

    exportTransactionsToExcel() {
        let html = `
            <table border="1">
                <tr>
                    <th>Tanggal</th>
                    <th>Jenis Pelanggan</th>
                    <th>ID Member</th>
                    <th>Pelanggan</th>
                    <th>No. Telepon</th>
                    <th>Items</th>
                    <th>Subtotal</th>
                    <th>Diskon</th>
                    <th>Total</th>
                    <th>Pembayaran</th>
                </tr>
        `;

        this.data.transactions.forEach((t) => {
            html += `
                <tr>
                    <td>${new Date(t.date).toLocaleDateString('id-ID')}</td>
                    <td>${t.customerType === 'member' ? 'Member' : 'Non Member'}</td>
                    <td>${t.memberId || '-'}</td>
                    <td>${t.customerName}</td>
                    <td>${t.customerPhone}</td>
                    <td>${(t.items || []).map((i) => `${i.name} (${i.quantity}x)`).join(', ')}</td>
                    <td>${t.subtotal || 0}</td>
                    <td>${t.discount ? t.discount.amount : 0}</td>
                    <td>${t.total || 0}</td>
                    <td>${t.paymentMethod}${t.bankName ? ` (${t.bankName})` : ''}</td>
                </tr>
            `;
        });

        html += '</table>';
        this.downloadExcel(html, 'riwayat_transaksi.xls');
    }

    exportMembersToExcel() {
        let html = `
            <table border="1">
                <tr>
                    <th>ID Member</th>
                    <th>Nama</th>
                    <th>No. Telepon</th>
                    <th>Total Transaksi</th>
                </tr>
        `;

        this.data.members.forEach((m) => {
            html += `
                <tr>
                    <td>${m.memberId}</td>
                    <td>${m.name}</td>
                    <td>${m.phone}</td>
                    <td>${m.totalTransactions || 0}</td>
                </tr>
            `;
        });

        html += '</table>';
        this.downloadExcel(html, 'data_member.xls');
    }

    downloadExcel(tableHtml, filename) {
        const blob = new Blob([tableHtml], { type: 'application/vnd.ms-excel' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
    }

    confirmDelete(title, message, onConfirm) {
        if (this.byId('confirmTitle')) this.byId('confirmTitle').textContent = title;
        if (this.byId('confirmMessage')) this.byId('confirmMessage').textContent = message;

        const oldOk = this.byId('confirmOkBtn');
        if (oldOk) {
            const newOk = oldOk.cloneNode(true);
            oldOk.parentNode.replaceChild(newOk, oldOk);
            newOk.addEventListener('click', () => {
                this.hideModal('confirmModal');
                onConfirm();
            });
        }

        this.showModal('confirmModal');
    }

    showModal(id) {
        this.byId(id)?.classList.remove('hidden');
    }

    hideModal(id) {
        this.byId(id)?.classList.add('hidden');
    }

    formatCurrency(num) {
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            minimumFractionDigits: 0
        }).format(Number(num || 0));
    }
}

let pos;
document.addEventListener('DOMContentLoaded', () => {
    pos = new PosSystem();
});