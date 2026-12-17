// ========================================================================
// FAST IMAGES (2026-12-17): on Vercel, product photos are served through the
// built-in image optimizer (resized + WebP, cached on the CDN). Locally the
// original file is used. If the optimizer ever fails, the original loads.
// ========================================================================
window.imgSrc = function (path, w) {
    try {
        if (!path || typeof path !== 'string') return path;
        if (!/\.vercel\.app$|freshcart/i.test(location.hostname) || location.hostname === 'localhost') return path;
        if (/^(https?:|data:|blob:)/i.test(path) || !/^\/?images\//.test(path)) return path;
        const sizes = [128, 256, 384, 640, 1080];
        const want = Math.min(1080, Math.round((w || 384) * Math.min(2, window.devicePixelRatio || 1)));
        const size = sizes.find(s => s >= want) || 1080;
        const clean = '/' + path.replace(/^\//, '');
        return '/_vercel/image?url=' + encodeURIComponent(clean) + '&w=' + size + '&q=75';
    } catch (e) { return path; }
};
document.addEventListener('error', function (e) {
    const img = e.target;
    if (!img || img.tagName !== 'IMG' || !img.src || img.src.indexOf('/_vercel/image') === -1) return;
    const orig = new URL(img.src).searchParams.get('url');
    if (orig) { img.onerror = null; img.src = orig; }
}, true);

// ========================================================================
// UNIT SYSTEM: Each product has a 'unit' type
// - 'kg'     → KG
// - 'litre'  → L
// - 'darjan' → Darjan (1 Darjan = 12 pieces)
// - 'pcs'    → pcs (counted items)
// - 'pack'   → Pack (packaged items)
// ========================================================================

const unitSuffixes = {
    kg: 'KG',
    litre: 'L',
    darjan: 'Darjan',
    pcs: 'pcs',
    pack: 'Pack'
};

// Helper: Format fractions cleanly (0.5 -> ½, 1.5 -> 1½)
function formatFraction(num) {
    if (num === 0.5) return '½';
    if (num === 0.25) return '¼';
    if (num === 0.75) return '¾';
    
    const integerPart = Math.floor(num);
    const decimalPart = Math.round((num - integerPart) * 100) / 100;
    if (decimalPart === 0.5) {
        return `${integerPart === 0 ? '' : integerPart}½`;
    }
    if (decimalPart === 0.25) {
        return `${integerPart === 0 ? '' : integerPart}¼`;
    }
    if (decimalPart === 0.75) {
        return `${integerPart === 0 ? '' : integerPart}¾`;
    }
    return num.toString();
}

// Helper: get unit label for a product (used in cart/checkout display)
function getUnitLabel(unitType, quantity) {
    if (!unitType) return `x${quantity}`;
    const formattedQty = formatFraction(quantity);
    switch (unitType) {
        case 'kg':     return `${formattedQty} KG`;
        case 'litre':  return `${formattedQty} L`;
        case 'darjan': {
            const totalPcs = Math.round(quantity * 12);
            return `${totalPcs} pcs (${formattedQty} Darjan)`;
        }
        case 'pcs':    return `${formattedQty} pcs`;
        case 'pack':   return `${formattedQty} Pack${quantity > 1 ? 's' : ''}`;
        default:       return `x${quantity}`;
    }
}

// Make helpers globally available
window.unitSuffixes = unitSuffixes;
window.getUnitLabel = getUnitLabel;
window.formatFraction = formatFraction;

const products = [
    // Vegetables (sold by KG) — prices in NPR
    { id: 1,  name: 'Potato',             category: 'vegetables', price: 35,   unit: 'kg',     image: 'images/products/potato.webp' },
    { id: 2,  name: 'Onion',              category: 'vegetables', price: 60,   unit: 'kg',     image: 'images/products/onions.jpg' },
    { id: 3,  name: 'Tomato',             category: 'vegetables', price: 55,   unit: 'kg',     image: 'images/products/tomato.webp' },
    { id: 4,  name: 'Cabbage',            category: 'vegetables', price: 40,   unit: 'kg',     image: 'images/products/cabbage.jpg' },
    { id: 5,  name: 'Cauliflower',        category: 'vegetables', price: 60,   unit: 'kg',     image: 'images/products/Cauliflower.jpg' },
    { id: 6,  name: 'Spinach',            category: 'vegetables', price: 50,   unit: 'kg',     image: 'images/products/Spinach.avif' },
    { id: 7,  name: 'Carrot',             category: 'vegetables', price: 50,   unit: 'kg',     image: 'images/products/Carrot.jpg' },
    { id: 8,  name: 'Brinjal (Eggplant)', category: 'vegetables', price: 45,   unit: 'kg',     image: 'images/products/Brinjal.webp' },
    { id: 9,  name: 'Green beans',        category: 'vegetables', price: 70,   unit: 'kg',     image: 'images/products/Green beans.jpg' },
    { id: 10, name: 'Cucumber',           category: 'vegetables', price: 40,   unit: 'kg',     image: 'images/products/Cucumber.jpg' },
    { id: 11, name: 'Pumpkin',            category: 'vegetables', price: 30,   unit: 'kg',     image: 'images/products/Pumpkin.jpg' },
    { id: 12, name: 'Garlic',             category: 'vegetables', price: 200,  unit: 'kg',     image: 'images/products/Garlic.jpg' },
    { id: 13, name: 'Ginger',             category: 'vegetables', price: 180,  unit: 'kg',     image: 'images/products/ginger.webp' },
    { id: 14, name: 'Green chili',        category: 'vegetables', price: 80,   unit: 'kg',     image: 'images/products/Green chili.jpg' },

    // Fruits — prices in NPR
    { id: 15, name: 'Apple',        category: 'fruits', price: 200,  unit: 'kg',     image: 'images/products/Apple.webp' },
    { id: 16, name: 'Banana',       category: 'fruits', price: 60,   unit: 'darjan', image: 'images/products/Banana.jpeg' },
    { id: 17, name: 'Orange',       category: 'fruits', price: 120,  unit: 'kg',     image: 'images/products/orange-fruit.avif' },
    { id: 18, name: 'Mango',        category: 'fruits', price: 120,  unit: 'kg',     image: 'images/products/Mango.jpg' },
    { id: 19, name: 'Papaya',       category: 'fruits', price: 60,   unit: 'kg',     image: 'images/products/Papaya.jpg' },
    { id: 20, name: 'Grapes',       category: 'fruits', price: 180,  unit: 'kg',     image: 'images/products/Grapes.jpg' },
    { id: 21, name: 'Pineapple',    category: 'fruits', price: 100,  unit: 'pcs',    image: 'images/products/Pineapple.webp' },
    { id: 22, name: 'Pomegranate',  category: 'fruits', price: 250,  unit: 'kg',     image: 'images/products/Pomegranate.webp' },
    { id: 23, name: 'Watermelon',   category: 'fruits', price: 80,   unit: 'pcs',    image: 'images/products/Watermelon.jpg' },
    { id: 24, name: 'Lemon',        category: 'fruits', price: 10,   unit: 'pcs',    image: 'images/products/Lemon.jpg' },

    // Grains & Staples — prices in NPR
    { id: 25, name: 'Rice',                   category: 'grains', price: 75,  unit: 'kg',   image: 'images/products/Rice.webp' },
    { id: 26, name: 'Wheat flour (Atta)',      category: 'grains', price: 55,  unit: 'kg',   image: 'images/products/Wheat flour.webp' },
    { id: 27, name: 'Maida (refined flour)',   category: 'grains', price: 50,  unit: 'kg',   image: 'images/products/Maida.jpg' },
    { id: 28, name: 'Corn flour',              category: 'grains', price: 80,  unit: 'kg',   image: 'images/products/Corn flour.jpg' },
    { id: 29, name: 'Oats',                    category: 'grains', price: 250, unit: 'pack', image: 'images/products/Oats.webp' },
    { id: 30, name: 'Pasta',                   category: 'grains', price: 120, unit: 'pack', image: 'images/products/Pasta.jpg' },
    { id: 31, name: 'Noodles',                 category: 'grains', price: 150, unit: 'pack', image: 'images/products/Noodles.png' },

    // Pulses & Legumes — prices in NPR
    { id: 32, name: 'Lentils (Dal)',          category: 'pulses', price: 180, unit: 'kg', image: 'images/products/Lentils.jpg' },
    { id: 33, name: 'Chickpeas (Chana)',      category: 'pulses', price: 130, unit: 'kg', image: 'images/products/Chickpeas (Chana).webp' },
    { id: 34, name: 'Kidney beans (Rajma)',   category: 'pulses', price: 150, unit: 'kg', image: 'images/products/Kidney beans (Rajma).webp' },
    { id: 35, name: 'Black gram (Urad dal)',  category: 'pulses', price: 160, unit: 'kg', image: 'images/products/Black gram (Urad dal).jpg' },
    { id: 36, name: 'Green gram (Moong dal)', category: 'pulses', price: 140, unit: 'kg', image: 'images/products/Green gram (Moong dal).jpg' },
    { id: 37, name: 'Peas',                   category: 'pulses', price: 80,  unit: 'kg', image: 'images/products/Peas.avif' },

    // Spices & Seasonings — prices in NPR
    { id: 38, name: 'Salt',              category: 'spices', price: 25,   unit: 'kg', image: 'images/products/Salt.webp' },
    { id: 39, name: 'Sugar',             category: 'spices', price: 90,   unit: 'kg', image: 'images/products/Sugar.jpg' },
    { id: 40, name: 'Turmeric powder',   category: 'spices', price: 300,  unit: 'kg', image: 'images/products/Turmeric powder.jpg' },
    { id: 41, name: 'Red chili powder',  category: 'spices', price: 350,  unit: 'kg', image: 'images/products/Red chili powder.jpeg' },
    { id: 42, name: 'Coriander powder',  category: 'spices', price: 250,  unit: 'kg', image: 'images/products/Coriander powder.jpg' },
    { id: 43, name: 'Cumin seeds',       category: 'spices', price: 400,  unit: 'kg', image: 'images/products/Cumin seeds.jpg' },
    { id: 44, name: 'Garam masala',      category: 'spices', price: 500,  unit: 'kg', image: 'images/products/Garam masala.webp' },
    { id: 45, name: 'Mustard seeds',     category: 'spices', price: 200,  unit: 'kg', image: 'images/products/Mustard seeds.jpeg' },
    { id: 46, name: 'Black pepper',      category: 'spices', price: 800,  unit: 'kg', image: 'images/products/Black pepper.jpg' },

    // Dairy Products — prices in NPR
    { id: 47, name: 'Milk',         category: 'dairy', price: 75,   unit: 'litre', image: 'images/products/Milk.avif' },
    { id: 48, name: 'Curd (Yogurt)',category: 'dairy', price: 90,   unit: 'litre', image: 'images/products/Curd (Yogurt).jpg' },
    { id: 49, name: 'Butter',       category: 'dairy', price: 700,  unit: 'kg',    image: 'images/products/Butter.jpg' },
    { id: 50, name: 'Cheese',       category: 'dairy', price: 800,  unit: 'kg',    image: 'images/products/Cheese.avif' },
    { id: 51, name: 'Ghee',         category: 'dairy', price: 1200, unit: 'litre', image: 'images/products/Ghee.jpg' },
    { id: 52, name: 'Paneer',       category: 'dairy', price: 400,  unit: 'kg',    image: 'images/products/Paneer.jpg' },

    // Meat & Protein — prices in NPR
    { id: 53, name: 'Chicken', category: 'meat', price: 450,  unit: 'kg',  image: 'images/products/Chicken.webp' },
    { id: 54, name: 'Mutton',  category: 'meat', price: 900,  unit: 'kg',  image: 'images/products/Mutton.jpg' },
    { id: 55, name: 'Fish',    category: 'meat', price: 350,  unit: 'kg',  image: 'images/products/Fish.jpg' },
    { id: 56, name: 'Eggs',    category: 'meat', price: 18,   unit: 'pcs', image: 'images/products/Eggs.avif' },

    // Beverages — prices in NPR
    { id: 57, name: 'Tea',           category: 'beverages', price: 500, unit: 'kg',    image: 'images/products/Tea.avif' },
    { id: 58, name: 'Coffee',        category: 'beverages', price: 800, unit: 'kg',    image: 'images/products/Coffee.avif' },
    { id: 59, name: 'Juice',         category: 'beverages', price: 120, unit: 'litre', image: 'images/products/Juice.avif' },
    { id: 60, name: 'Soft drinks',   category: 'beverages', price: 80,  unit: 'litre', image: 'images/products/Soft drinks.webp' },
    { id: 61, name: 'Mineral water', category: 'beverages', price: 30,  unit: 'litre', image: 'images/products/Mineral water.jpg' },

    // Snacks & Packaged Foods — prices in NPR
    { id: 62, name: 'Biscuits',       category: 'snacks', price: 50,  unit: 'pack', image: 'images/products/biscuite.webp' },
    { id: 63, name: 'Chips',          category: 'snacks', price: 50,  unit: 'pack', image: 'images/products/Chips.jpg' },
    { id: 64, name: 'Instant noodles',category: 'snacks', price: 35,  unit: 'pack', image: 'images/products/Instant noodles.jpg' },
    { id: 65, name: 'Chocolates',     category: 'snacks', price: 200, unit: 'pack', image: 'images/products/Chocolates.avif' },
    { id: 66, name: 'Bread',          category: 'snacks', price: 55,  unit: 'pack', image: 'images/products/bread.webp' },
    { id: 67, name: 'Jam',            category: 'snacks', price: 200, unit: 'pack', image: 'images/products/Jam.jpg' },
    { id: 68, name: 'Peanut butter',  category: 'snacks', price: 350, unit: 'pack', image: 'images/products/Peanut butter.jpg' },

    // Household Items — prices in NPR
    { id: 69, name: 'Soap',              category: 'household', price: 60,  unit: 'pack',  image: 'images/products/Soap.jpg' },
    { id: 70, name: 'Shampoo',           category: 'household', price: 350, unit: 'litre', image: 'images/products/Shampoo.jpg' },
    { id: 71, name: 'Toothpaste',        category: 'household', price: 130, unit: 'pack',  image: 'images/products/Toothpaste.jpg' },
    { id: 72, name: 'Detergent',         category: 'household', price: 200, unit: 'kg',    image: 'images/products/Detergent.webp' },
    { id: 73, name: 'Dishwashing liquid',category: 'household', price: 150, unit: 'litre', image: 'images/products/Dishwashing liquid.jpg' },
    { id: 74, name: 'Toilet cleaner',    category: 'household', price: 150, unit: 'litre', image: 'images/products/Toilet cleaner.jpg' }
];

const categoryColors = {
    vegetables: { bg: 'E8F5E9', fg: '2E7D32' },
    fruits: { bg: 'FFF3E0', fg: 'E65100' },
    grains: { bg: 'FFF8E1', fg: 'F57F17' },
    pulses: { bg: 'EFEBE9', fg: '4E342E' },
    spices: { bg: 'FBE9E7', fg: 'BF360C' },
    dairy: { bg: 'E3F2FD', fg: '1565C0' },
    meat: { bg: 'FFEBEE', fg: 'C62828' },
    beverages: { bg: 'F3E5F5', fg: '6A1B9A' },
    snacks: { bg: 'FFFDE7', fg: 'F57F17' },
    household: { bg: 'ECEFF1', fg: '37474F' }
};

// Product images are correctly loaded from the predefined Unsplash URLs in the products array.

// Escape text before putting it into innerHTML (prevents script injection via URL/search)
function escapeText(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

async function fetchProductsFromDatabase() {
    try {
        // Wait until supabase is loaded
        for (let i = 0; i < 20; i++) {
            if (window.supabase) break;
            await new Promise(resolve => setTimeout(resolve, 100));
        }
        
        if (window.supabase) {
            const { data, error } = await window.supabase
                .from('products')
                .select('*')
                .order('id', { ascending: true });
                
            if (error) throw error;
            
            if (data && data.length > 0) {
                console.log(`Successfully fetched ${data.length} products dynamically from Supabase.`);
                // Mutate the const array in-place
                products.length = 0;
                data.forEach(item => {
                    products.push({
                        id: parseInt(item.id),
                        name: item.name,
                        category: item.category,
                        price: parseFloat(item.price),
                        unit: item.unit || 'kg',
                        image: item.image,
                        // optional columns (supabase/migrations/20261217_featured_and_dates.sql)
                        is_featured: item.is_featured === true,
                        mfg_date: item.mfg_date || null,
                        expiry_date: item.expiry_date || null,
                        stock: (item.stock === undefined || item.stock === null) ? null : Number(item.stock)
                    });
                });
            }
        }
    } catch (err) {
        console.warn("Could not load products from Supabase database. Falling back to local static catalog.", err);
    }
}

// SEO: add an ItemList (JSON-LD) of the products shown on /products (or /products?category=x),
// built from the same live product data and prices the page displays. Never throws.
function injectProductListSchema() {
    try {
        if (!document.getElementById('productGrid') || document.getElementById('productListSchema')) return;
        const SITE = 'https://freshcart-rust.vercel.app/';
        const params = new URLSearchParams(window.location.search);
        const cat = (params.get('category') || '').toLowerCase();
        const known = Object.prototype.hasOwnProperty.call(categoryColors, cat);
        const pageUrl = SITE + 'products' + (known ? '?category=' + cat : '');
        const list = products.filter(p => !known || p.category === cat);
        if (list.length === 0) return;
        const data = {
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            name: known ? `FreshCart ${cat} - Kathmandu` : 'FreshCart groceries - Kathmandu',
            url: pageUrl,
            numberOfItems: list.length,
            itemListElement: list.map((p, i) => {
                const offer = {
                    '@type': 'Offer',
                    price: Number(p.price).toFixed(2),
                    priceCurrency: 'NPR',
                    url: pageUrl,
                    availability: p.stock === 0 ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock',
                    seller: { '@type': 'Organization', name: 'FreshCart' }
                };
                const unit = (window.unitSuffixes || {})[p.unit];
                if (unit) {
                    offer.priceSpecification = {
                        '@type': 'UnitPriceSpecification',
                        price: Number(p.price).toFixed(2),
                        priceCurrency: 'NPR',
                        unitText: unit
                    };
                }
                const item = {
                    '@type': 'Product',
                    name: p.name,
                    category: p.category,
                    offers: offer
                };
                if (p.image) item.image = new URL(p.image, SITE).href;
                return { '@type': 'ListItem', position: i + 1, item };
            })
        };
        const s = document.createElement('script');
        s.type = 'application/ld+json';
        s.id = 'productListSchema';
        s.textContent = JSON.stringify(data);
        document.head.appendChild(s);
    } catch (e) {
        console.warn('Product schema not added:', e);
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    const grid = document.getElementById('productGrid');
    const filter = document.getElementById('category-filter');
    const searchInput = document.getElementById('productSearchInput');

    if (grid) {
        let currentCategory = 'all';
        let currentSearch = '';
        let currentSort = 'default';
        let currentPriceRange = 'all';
        let currentUnit = 'all';
        let wishlistOnly = false;
        let currentViewMode = localStorage.getItem('freshcart_view_mode') || 'grid';

        // Attempt dynamic load
        await fetchProductsFromDatabase();
        injectProductListSchema();

        // Check if there's a search param in URL
        const params = new URLSearchParams(window.location.search);
        if (params.has('search')) {
            currentSearch = params.get('search').toLowerCase();
            if (searchInput) {
                searchInput.value = currentSearch;
            }
        }

        if (params.has('category')) {
            currentCategory = params.get('category').toLowerCase();
            if (filter) {
                filter.value = currentCategory;
            }
        }

        const unitSelect = document.getElementById('unit-filter');

        const renderActiveFilterChips = () => {
            const chipsEl = document.getElementById('activeFilterChips');
            if (!chipsEl) return;
            const chips = [];
            if (currentCategory !== 'all') chips.push({ label: `Category: ${escapeText(currentCategory)}`, clear: () => { currentCategory = 'all'; if (filter) filter.value = 'all'; } });
            if (currentSearch) chips.push({ label: `Search: "${escapeText(currentSearch)}"`, clear: () => { currentSearch = ''; if (searchInput) searchInput.value = ''; } });
            if (currentPriceRange !== 'all') {
                const labels = { under100: 'Under Rs. 100', '100to300': 'Rs. 100 – 300', over300: 'Rs. 300+' };
                chips.push({ label: labels[currentPriceRange] || currentPriceRange, clear: () => { currentPriceRange = 'all'; document.querySelectorAll('.price-pill').forEach(b => b.classList.toggle('active', b.dataset.range === 'all')); } });
            }
            if (currentUnit !== 'all') chips.push({ label: `Unit: ${currentUnit.toUpperCase()}`, clear: () => { currentUnit = 'all'; if (unitSelect) unitSelect.value = 'all'; } });
            if (wishlistOnly) chips.push({ label: 'Wishlist Only', clear: () => { wishlistOnly = false; document.getElementById('wishlistFilterBtn')?.classList.remove('active'); } });

            if (chips.length === 0) {
                chipsEl.innerHTML = '';
                chipsEl.style.display = 'none';
                return;
            }
            chipsEl.style.display = 'flex';
            chipsEl.innerHTML = chips.map((c, idx) => `
                <span class="active-chip">${c.label} <button type="button" onclick="window._clearFilterChip(${idx})" aria-label="Remove filter">&times;</button></span>
            `).join('') + `<button type="button" class="clear-all-chips-btn" onclick="resetFilters()">Clear All</button>`;

            window._clearFilterChip = (idx) => {
                if (chips[idx]) {
                    chips[idx].clear();
                    filterProducts();
                }
            };
        };

        const filterProducts = () => {
            let filtered = [...products];
            if (currentCategory !== 'all') {
                filtered = filtered.filter(p => p.category === currentCategory);
            }
            if (currentSearch) {
                filtered = filtered.filter(p =>
                    p.name.toLowerCase().includes(currentSearch) ||
                    p.category.toLowerCase().includes(currentSearch)
                );
            }
            if (currentPriceRange === 'under100') {
                filtered = filtered.filter(p => p.price < 100);
            } else if (currentPriceRange === '100to300') {
                filtered = filtered.filter(p => p.price >= 100 && p.price <= 300);
            } else if (currentPriceRange === 'over300') {
                filtered = filtered.filter(p => p.price > 300);
            }
            if (currentUnit !== 'all') {
                filtered = filtered.filter(p => (p.unit || 'kg') === currentUnit);
            }
            if (wishlistOnly) {
                const wishlist = JSON.parse(localStorage.getItem('freshcart_wishlist') || '[]');
                filtered = filtered.filter(p => wishlist.includes(p.id));
            }
            if (currentSort === 'price-asc') {
                filtered.sort((a, b) => a.price - b.price);
            } else if (currentSort === 'price-desc') {
                filtered.sort((a, b) => b.price - a.price);
            } else if (currentSort === 'name-asc') {
                filtered.sort((a, b) => a.name.localeCompare(b.name));
            }

            const countLabel = document.getElementById('productsCountLabel');
            if (countLabel) {
                countLabel.textContent = `Showing ${filtered.length} of ${products.length} fresh products`;
            }
            const pageTitle = document.getElementById('pageTitle');
            if (pageTitle) {
                const catNames = {
                    all: 'All Fresh Products', vegetables: 'Fresh Vegetables', fruits: 'Organic Fruits',
                    grains: 'Grains & Staples', pulses: 'Pulses & Legumes', spices: 'Spices & Seasonings',
                    dairy: 'Dairy Products', meat: 'Meat & Protein', beverages: 'Beverages',
                    snacks: 'Snacks & Bakery', household: 'Household Items'
                };
                pageTitle.textContent = currentSearch
                    ? `Search: "${currentSearch}"`
                    : (catNames[currentCategory] || 'All Fresh Products');
            }

            // Sync category nav pills
            document.querySelectorAll('.cat-nav-item').forEach(item => {
                item.classList.toggle('active', item.dataset.cat === currentCategory);
            });

            renderActiveFilterChips();
            renderProducts(filtered);
        };

        window.filterProducts = filterProducts;
        window.renderProducts = renderProducts;

        window.sortProducts = (sortVal) => {
            currentSort = sortVal || 'default';
            filterProducts();
        };

        window.setPriceRange = (range, btnEl) => {
            currentPriceRange = range || 'all';
            document.querySelectorAll('.price-pill').forEach(b => b.classList.toggle('active', b === btnEl));
            filterProducts();
        };

        window.toggleWishlistFilter = (btnEl) => {
            wishlistOnly = !wishlistOnly;
            if (btnEl) btnEl.classList.toggle('active', wishlistOnly);
            filterProducts();
        };

        window.setProductViewMode = (mode) => {
            currentViewMode = mode === 'list' ? 'list' : 'grid';
            localStorage.setItem('freshcart_view_mode', currentViewMode);
            grid.classList.toggle('list-view', currentViewMode === 'list');
            document.querySelectorAll('.view-toggle-btn').forEach(b => {
                b.classList.toggle('active', b.dataset.view === currentViewMode);
            });
        };

        window.resetAllProductFilters = () => {
            currentCategory = 'all';
            currentSearch = '';
            currentSort = 'default';
            currentPriceRange = 'all';
            currentUnit = 'all';
            wishlistOnly = false;
            if (filter) filter.value = 'all';
            if (searchInput) searchInput.value = '';
            if (unitSelect) unitSelect.value = 'all';
            const sortEl = document.getElementById('sort-filter');
            if (sortEl) sortEl.value = 'default';
            document.getElementById('wishlistFilterBtn')?.classList.remove('active');
            document.querySelectorAll('.price-pill').forEach(b => b.classList.toggle('active', b.dataset.range === 'all'));
            filterProducts();
        };

        // Apply initial view mode & render
        window.setProductViewMode(currentViewMode);
        filterProducts();

        if (filter) {
            filter.addEventListener('change', (e) => {
                currentCategory = e.target.value;
                filterProducts();
            });
        }

        if (unitSelect) {
            unitSelect.addEventListener('change', (e) => {
                currentUnit = e.target.value;
                filterProducts();
            });
        }

        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                currentSearch = e.target.value.toLowerCase().trim();
                filterProducts();
            });
        }
    }
});

function renderProducts(items) {
    const grid = document.getElementById('productGrid');
    const emptyState = document.getElementById('emptyState');
    if (!grid) return;

    const list = items || products;
    grid.innerHTML = '';

    if (list.length === 0) {
        if (emptyState) {
            emptyState.style.display = 'block';
        } else {
            grid.innerHTML = '<div style="grid-column: 1 / -1; text-align: center; padding: 40px; color: var(--text-muted);">No products found matching your search.</div>';
        }
        return;
    }

    if (emptyState) emptyState.style.display = 'none';

    const cart = JSON.parse(localStorage.getItem('freshcart') || '[]');
    const wishlist = JSON.parse(localStorage.getItem('freshcart_wishlist') || '[]');

    list.forEach(item => {
        const div = document.createElement('div');
        div.className = 'product-card';

        const unitType = item.unit || 'kg';
        const unitSuffix = unitSuffixes[unitType] || 'KG';

        // Step is 0.5 for kg/litre/darjan, 1 for pcs/pack
        const isDecimalUnit = ['kg', 'litre', 'darjan'].includes(unitType);
        const step = isDecimalUnit ? 0.5 : 1;
        const defaultValue = isDecimalUnit ? 0.5 : 1;

        // Get price label suffix based on unit
        let priceUnit = '';
        switch (unitType) {
            case 'kg':     priceUnit = '/KG'; break;
            case 'litre':  priceUnit = '/L'; break;
            case 'darjan': priceUnit = '/Darjan'; break;
            case 'pcs':    priceUnit = '/pc'; break;
            case 'pack':   priceUnit = '/Pack'; break;
        }

        const badgeLabel = item.category === 'vegetables' || item.category === 'fruits' ? 'Farm Fresh' : 'Quality';
        const isWished = wishlist.includes(item.id);
        const inCartItem = cart.find(c => c.id === item.id);
        const inCartBadge = inCartItem
            ? `<span class="badge badge-orange in-cart-pill" id="incart-${item.id}"><i class="fa-solid fa-basket-shopping"></i> ${inCartItem.quantity} ${unitSuffix}</span>`
            : `<span class="badge badge-orange in-cart-pill" id="incart-${item.id}" style="display:none;"></span>`;

        div.innerHTML = `
            <div class="product-card-img-wrap skeleton">
                <img src="${imgSrc(item.image, 300)}" alt="${item.name}" class="product-img" loading="lazy" decoding="async" onload="this.parentElement.classList.remove('skeleton');this.style.opacity='1';" style="opacity:0;transition:opacity 0.3s ease,transform 0.4s ease;" onerror="this.onerror=null;this.parentElement.classList.remove('skeleton');this.src='';this.style.cssText='opacity:1;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#e8f7e3,#c8ecc0);color:#2D4A35;font-size:2.5rem;font-weight:800;width:100%;height:200px;';this.alt='${item.name[0].toUpperCase()}';">
                <div class="product-card-badges">
                    <span class="badge badge-green">${badgeLabel}</span>
                    ${inCartBadge}
                </div>
                <div class="product-card-actions">
                    <button type="button" class="product-action-btn" title="Quick View" onclick="event.stopPropagation(); if(typeof recordRecentlyViewed==='function') recordRecentlyViewed(${item.id}); if(typeof openQuickView==='function') openQuickView(${item.id});"><i class="fa-solid fa-eye"></i></button>
                    <button type="button" class="product-action-btn ${isWished ? 'wished' : ''}" title="Save to Wishlist" onclick="event.stopPropagation(); if(typeof toggleWishlist==='function') toggleWishlist(${item.id}, this); if(typeof updateProductsWishlistCount==='function') updateProductsWishlistCount();"><i class="fa-${isWished ? 'solid' : 'regular'} fa-heart"></i></button>
                </div>
            </div>
            <div class="product-card-body">
                <div class="product-category">${item.category}</div>
                <h3 class="product-name">${item.name}</h3>
                <div class="product-price-row">
                    <div class="product-price">Rs. ${item.price.toFixed(2)} <span class="price-unit">${priceUnit}</span></div>
                </div>
                <div class="product-qty">
                    <button class="qty-btn" onclick="adjustProductQty(${item.id}, -1)">−</button>
                    <div class="qty-input-wrapper">
                        <input type="number" id="qty-${item.id}" value="${defaultValue}" min="0.1" step="${step}" class="qty-number-input">
                        <span class="qty-unit-label">${unitSuffix}</span>
                    </div>
                    <button class="qty-btn" onclick="adjustProductQty(${item.id}, 1)">+</button>
                </div>
                <button class="btn-add-cart" onclick="addToCart(${item.id}, event)"${isProductAvailable(item) ? '' : ' disabled title="Out of stock" style="opacity:.55;cursor:not-allowed"'}>
                    <i class="fa-solid fa-cart-plus"></i> Add to Cart
                </button>
            </div>
        `;
        grid.appendChild(div);
    });
}

window.adjustProductQty = function(id, direction) {
    const input = document.getElementById('qty-' + id);
    if (!input) return;
    const step = parseFloat(input.step) || 1;
    let val = parseFloat(input.value) || 0;
    val += direction * step;
    if (val < 0.1) val = 0.1;
    input.value = Math.round(val * 100) / 100;
};

window.addToCart = function(productId, event) {
    const product = products.find(p => p.id === productId);
    if (!product) return;

    let cart = JSON.parse(localStorage.getItem('freshcart') || '[]');
    const existingIndex = cart.findIndex(item => item.id === productId);

    const qtyInput = document.getElementById('qty-' + productId);
    let addedQuantity = qtyInput ? parseFloat(qtyInput.value) : 1;
    if (!(addedQuantity > 0)) addedQuantity = 1; // empty/negative input would make the cart total NaN
    if (!['kg', 'litre', 'darjan'].includes(product.unit)) addedQuantity = Math.max(1, Math.round(addedQuantity));
    if (!isProductAvailable(product)) { if (typeof showToast === 'function') showToast('Sorry, this item is out of stock right now.', 'info'); return; }

    if (existingIndex >= 0) {
        // Accumulate quantity
        cart[existingIndex].quantity += addedQuantity;
        cart[existingIndex].quantity = Math.round(cart[existingIndex].quantity * 100) / 100;
        cart[existingIndex].unit = product.unit || 'kg';
    } else {
        cart.push({ ...product, quantity: addedQuantity, unit: product.unit || 'kg' });
    }

    localStorage.setItem('freshcart', JSON.stringify(cart));

    // Update card "In Cart" badge
    const inCartEl = document.getElementById('incart-' + productId);
    const updatedItem = cart.find(i => i.id === productId);
    if (inCartEl && updatedItem) {
        const suffix = unitSuffixes[updatedItem.unit || 'kg'] || 'KG';
        inCartEl.innerHTML = `<i class="fa-solid fa-basket-shopping"></i> ${updatedItem.quantity} ${suffix}`;
        inCartEl.style.display = 'inline-flex';
    }
    if (typeof updateDeliveryProgressBar === 'function') {
        updateDeliveryProgressBar();
    }
    
    // Call global function from main.js if available
    if (typeof updateGlobalCartCount === 'function') {
        updateGlobalCartCount();
    }
    
    // Show added feedback
    if (event && event.currentTarget) {
        const btn = event.currentTarget;
        const oldHTML = btn.innerHTML;
        btn.innerHTML = '<i class="fa-solid fa-check"></i> Added!';
        btn.classList.add('added');
        setTimeout(() => {
            btn.innerHTML = oldHTML;
            btn.classList.remove('added');
        }, 1200);
    }
}



// ---------------------------------------------------------------------------
// Live catalogue on every page (home, cart, checkout...), not only /products.
// Then repair the saved cart so it always uses today's real prices and drops
// products that no longer exist (the database rejects unknown products).
// window.productsReady resolves when this is done.
// ---------------------------------------------------------------------------
function syncCartWithLiveProducts() {
    try {
        const cart = JSON.parse(localStorage.getItem('freshcart') || '[]');
        if (!Array.isArray(cart) || cart.length === 0) return false;
        const byId = new Map(products.map(p => [Number(p.id), p]));
        let changed = false;
        const fixed = [];
        cart.forEach(item => {
            const live = byId.get(Number(item.id));
            const today = new Date().toISOString().slice(0, 10);
            const unavailable = !live || live.stock === 0 || (live.expiry_date && String(live.expiry_date).slice(0, 10) < today);
            if (unavailable) { changed = true; return; }
            if (item.price !== live.price || item.name !== live.name || item.unit !== live.unit || item.image !== live.image) changed = true;
            fixed.push({ ...item, id: live.id, name: live.name, price: live.price, unit: live.unit, image: live.image, category: live.category });
        });
        if (changed) {
            localStorage.setItem('freshcart', JSON.stringify(fixed));
            if (typeof updateGlobalCartCount === 'function') updateGlobalCartCount();
            if (typeof renderCart === 'function') renderCart();
            if (typeof window.onCartRefreshed === 'function') window.onCartRefreshed();
        }
        return changed;
    } catch (e) { return false; }
}

// Is this product orderable right now? (stock 0 or past expiry = no)
function isProductAvailable(p) {
    if (!p) return false;
    if (p.stock === 0) return false;
    const today = new Date().toISOString().slice(0, 10);
    if (p.expiry_date && String(p.expiry_date).slice(0, 10) < today) return false;
    return true;
}

window.productsReady = (async () => {
    if (!document.getElementById('productGrid')) {
        await fetchProductsFromDatabase();
    } else {
        // products page loads them itself; wait until that is done
        for (let i = 0; i < 60 && products.length && !('stock' in products[0]); i++) {
            await new Promise(r => setTimeout(r, 100));
        }
    }
    syncCartWithLiveProducts();
    return products;
})();
