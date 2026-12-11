(function () {
    const GATEWAY_NAME = 'piraeusbank_gateway';
    const settings = (window.wc && window.wc.wcSettings && window.wc.wcSettings.getSetting) ? window.wc.wcSettings.getSetting(GATEWAY_NAME + '_data', {}) : {};
    if (!settings) {
        return;
    }

    const label = window.wp && window.wp.htmlEntities ? window.wp.htmlEntities.decodeEntities(settings.title || '') : (settings.title || 'Piraeus Bank Gateway');
    const cardHolderEnabled = settings.cardHolderEnabled || false;
    const pb_installments = settings.pb_installments || 1;
    const pb_installments_variation = settings.pb_installments_variation || '';
    const no_installments_label = settings.no_installments_label || 'Without installments';

    const Content = () => {
        return window.wp.htmlEntities.decodeEntities(settings.description || '');
    };

    const Label = () => {
        const elements = [];

        elements.push(label);

        if (settings.icon) {
            elements.push(
                Object(window.wp.element.createElement)('img', {
                    src: settings.icon,
                    alt: label,
                    style: {
                        marginRight: '8px',
                        height: '24px',
                        verticalAlign: 'middle'
                    }
                })
            );
        }

        return Object(window.wp.element.createElement)('span', null, ...elements);
    };

    const Block_Gateway = {
        name: GATEWAY_NAME,
        // label: label,
        label: Object(window.wp.element.createElement)(Label, null),
        content: Object(window.wp.element.createElement)(Content, null),
        edit: Object(window.wp.element.createElement)(Content, null),
        canMakePayment: () => true,
        ariaLabel: label,
        supports: {
            features: settings.supports,
        },
    };
    window.wc.wcBlocksRegistry.registerPaymentMethod(Block_Gateway);

    /**
     * toggle visibility of fields based on selected payment method
     * and update installments options on cart update
     */
    const { select, subscribe } = wp.data;
    const cardFieldId = 'piraeusbank-card-holder';
    const installmentsFieldId = 'piraeusbank-installments';
    let previousPaymentMethod = '';

    function getFieldEl(fieldId) {
        return document.querySelector(`[data-field-id="${fieldId}"]`);
    }

    // Same rules as Installments::max_for_amount() (tested with tests/installments-cases.json).
    function maxInstallments(amount, fixed, variation) {
        const bound = function (n) { return Math.max(1, Math.min(24, isNaN(n) ? 1 : n)); };
        if (!variation || String(variation).trim() === '') {
            return bound(parseInt(fixed, 10));
        }
        let max = 1;
        String(variation).split(',').forEach(function (rule) {
            const parts = rule.split(':').map(function (p) { return p.trim(); });
            if (parts.length !== 2 || parts[0] === '' || parts[1] === '' || isNaN(parts[0]) || isNaN(parts[1])) {
                return;
            }
            if (amount >= parseFloat(parts[0])) {
                max = Math.max(max, bound(parseInt(parts[1], 10)));
            }
        });
        return max;
    }

    function updateInstallmentsOptions(amount) {
        const max_installments = maxInstallments(amount, pb_installments, pb_installments_variation);

        const instField = getFieldEl(installmentsFieldId);
        const instContainer = instField ? instField.closest('.wc-block-components-select-input') : null;
        if ( !instContainer ) return;

        if ( max_installments <= 1 ) {
            instContainer.style.display = 'none';
            return;
        }

        instContainer.style.display = '';
        instField.innerHTML = '';
        for ( let i = 1; i <= max_installments; i++ ) {
            const optionEl = document.createElement('option');
            optionEl.value = i;
            optionEl.textContent = i === 1 ? no_installments_label : i.toString();
            instField.appendChild(optionEl);
        }
    }

    const onCartUpdate = () => {
        const paymentStore = select( 'wc/store/payment' );
        const currentPaymentMethod = paymentStore.getActivePaymentMethod();
        if ( currentPaymentMethod !== GATEWAY_NAME ) {
            return;
        }

        const totals = select( 'wc/store/cart' ).getCartTotals();

        updateInstallmentsOptions( totals.total_price / 100 ); // total_price is in cents
    };
    subscribe( onCartUpdate, 'wc/store/cart' );

    const onPaymentChange = () => {
        const paymentStore = select( 'wc/store/payment' );

        const currentPaymentMethod = paymentStore.getActivePaymentMethod();
        if ( currentPaymentMethod !== previousPaymentMethod ) {
            previousPaymentMethod = currentPaymentMethod;

            const cardField = getFieldEl(cardFieldId);
            cardField && (cardField.closest('.wc-block-components-text-input').style.display = (currentPaymentMethod === GATEWAY_NAME && cardHolderEnabled) ? '' : 'none');

            const instField = getFieldEl(installmentsFieldId);
            if ( instField ) {
                if ( currentPaymentMethod !== GATEWAY_NAME ) {
                    instField.closest('.wc-block-components-select-input').style.display = 'none';
                } else {
                    onCartUpdate();
                }
            }
        }
    };
    subscribe( onPaymentChange, 'wc/store/payment' );
})();
