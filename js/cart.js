document.addEventListener('DOMContentLoaded', renderCart);

function getCart() {
    return JSON.parse(localStorage.getItem('freshcart') || '[]');
}

function saveCart(cart) {
    localStorage.setItem('freshcart', JSON.stringify(cart));
    if (typeof updateGlobalCartCount === 'function') {
        updateGlobalCartCount();
    }
}

function renderCart() {
    const container     = document.getElementById('cartItemsContainer');
    const subtotalEl    = document.getElementById('subtotalAmount');
    const totalEl       = document.getElementById('totalAmount');
    const deliveryEl    = document.getElementById('deliveryAmount');
    const progressEl    = document.getElementById('cartDeliveryProgress');
    const countBadge    = document.getElementById('cartItemCountBadge');
    const clearBtn      = document.getElementById('clearCartBtn');

    if (!container) return;

    const cart = getCart();
    if (countBadge) countBadge.textContent = cart.length;
    if (clearBtn)   clearBtn.style.display = cart.length > 0 ? 'inline-flex' : 'none';

    if (cart.length === 0) {
        container.innerHTML = `
            <div class="empty-cart">
                <i class="fa-solid fa-cart-shopping empty-cart-icon"></i>
                <h3>Your cart is empty</h3>
                <p style="margin-top: 8px; margin-bottom: 22px;">Looks like you haven't added any fresh groceries yet.</p>
                <a href="products.html" class="btn btn-primary"><i class="fa-solid fa-store"></i> Start Shopping</a>
            </div>
        `;
        subtotalEl.textContent = 'Rs. 0.00';
        totalEl.textContent = 'Rs. 0.00';
        if (deliveryEl) deliveryEl.textContent = 'Rs. 0.00';
        if (progressEl) progressEl.style.display = 'none';
        return;
    }

    container.innerHTML = '';
    let subtotal = 0;

    cart.forEach(item => {
        subtotal += item.price * item.quantity;

        const unitType = item.unit || 'kg';
        const unitSuffix = (typeof unitSuffixes !== 'undefined') ? (unitSuffixes[unitType] || 'KG') : 'KG';
        const step = ['kg', 'litre', 'darjan'].includes(unitType) ? 0.5 : 1;

        const div = document.createElement('div');
        div.className = 'cart-item';
        div.innerHTML = `
            <img src="${imgSrc(item.image, 120)}" alt="${item.name}" class="cart-item-img" loading="lazy" decoding="async">
            <div class="cart-item-info">
                <h3 class="cart-item-title">${item.name}</h3>
                <div style="font-size:0.8rem;color:var(--text-muted);margin-bottom:3px;">Rs. ${parseFloat(item.price).toFixed(2)} / ${unitSuffix}</div>
                <div class="cart-item-price">Rs. ${(item.price * item.quantity).toFixed(2)}</div>
            </div>
            <div class="cart-item-actions">
                <button class="qty-btn" onclick="updateQuantity(${item.id}, -1)">−</button>
                <div class="qty-input-wrapper cart-page-qty-wrapper">
                    <input type="number" value="${item.quantity}" min="0.1" step="${step}" class="qty-number-input cart-page-qty-input" onchange="updateCartInput(${item.id}, this.value)">
                    <span class="qty-unit-label">${unitSuffix}</span>
                </div>
                <button class="qty-btn" onclick="updateQuantity(${item.id}, 1)">+</button>
                <button class="remove-btn" title="Remove item" onclick="removeItem(${item.id})">
                    <i class="fa-solid fa-trash-can"></i>
                </button>
            </div>
        `;
        container.appendChild(div);
    });

    const freeThreshold = 500;
    const remaining = Math.max(0, freeThreshold - subtotal);
    const pct = Math.min(100, Math.round((subtotal / freeThreshold) * 100));
    const deliveryFee = subtotal >= freeThreshold ? 0 : (subtotal > 0 ? 50 : 0);

    if (progressEl) {
        progressEl.style.display = 'block';
        progressEl.innerHTML = `
            ${remaining > 0
                ? `🚚 Add <strong>Rs. ${remaining.toFixed(0)}</strong> more to unlock <strong>FREE Delivery</strong>!`
                : `🎉 <strong>Congrats!</strong> You unlocked <strong>FREE Delivery</strong>!`}
            <div class="cart-delivery-track"><div class="cart-delivery-fill" style="width:${pct}%;"></div></div>
        `;
    }

    if (deliveryEl) {
        deliveryEl.innerHTML = deliveryFee === 0
            ? '<strong style="color:var(--primary);">FREE</strong>'
            : `Rs. ${deliveryFee.toFixed(2)}`;
    }
    subtotalEl.textContent = `Rs. ${subtotal.toFixed(2)}`;
    totalEl.textContent = `Rs. ${(subtotal + deliveryFee).toFixed(2)}`;
}

window.clearFullCart = function() {
    if (!confirm('Remove all items from your cart?')) return;
    saveCart([]);
    renderCart();
};

window.updateCartInput = function(id, newValue) {
    let cart = getCart();
    const index = cart.findIndex(item => item.id === id);
    if (index >= 0) {
        let parsed = parseFloat(newValue);
        if (isNaN(parsed) || parsed <= 0) {
            cart.splice(index, 1);
        } else {
            cart[index].quantity = Math.round(parsed * 100) / 100;
        }
        saveCart(cart);
        renderCart();
    }
};

window.updateQuantity = function(id, direction) {
    let cart = getCart();
    const index = cart.findIndex(item => item.id === id);
    if (index >= 0) {
        const item = cart[index];
        const step = ['kg', 'litre', 'darjan'].includes(item.unit) ? 0.5 : 1;
        item.quantity += direction * step;
        item.quantity = Math.round(item.quantity * 100) / 100;
        if (item.quantity <= 0) {
            cart.splice(index, 1);
        }
        saveCart(cart);
        renderCart();
    }
};

window.removeItem = function(id) {
    let cart = getCart();
    cart = cart.filter(item => item.id !== id);
    saveCart(cart);
    renderCart();
};
