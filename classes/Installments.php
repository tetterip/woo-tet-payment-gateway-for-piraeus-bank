<?php

namespace Papaki\PiraeusBank\WooCommerce;
if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

/**
 * Pure: how many installments an order may be split into.
 *
 * Two settings decide it: a fixed maximum (pb_installments, 1–24) and optional amount rules
 * (pb_installments_variation, "80:2, 160:4, 300:8": from 80 € allow 2, from 160 € allow 4…).
 * When rules are set they replace the fixed maximum. Classic checkout, Block Checkout and
 * the server-side check all go through here, so they cannot disagree.
 */
class Installments {

    /** The bank accepts at most 24 installments. */
    public const LIMIT = 24;

    /**
     * Parse the amount rules, ignoring malformed ones.
     *
     * @param string $variation
     *
     * @return array<int, array{0: float, 1: int}> [ [ min_amount, installments ], … ]
     */
    public static function rules( string $variation ): array {
        $rules = [];
        foreach ( explode( ',', $variation ) as $rule ) {
            $parts = array_map( 'trim', explode( ':', $rule ) );
            if ( count( $parts ) !== 2 || ! is_numeric( $parts[0] ) || ! is_numeric( $parts[1] ) ) {
                continue;
            }
            $rules[] = [ (float) $parts[0], self::bound( (int) $parts[1] ) ];
        }
        return $rules;
    }

    /**
     * Maximum installments for an order total.
     *
     * @param float  $amount
     * @param int    $fixed     Fixed maximum setting.
     * @param string $variation Amount rules setting.
     *
     * @return int 1 or more.
     */
    public static function max_for_amount( float $amount, int $fixed, string $variation ): int {
        if ( trim( $variation ) === '' ) {
            return self::bound( $fixed );
        }
        $max = 1;
        foreach ( self::rules( $variation ) as [ $min_amount, $installments ] ) {
            if ( $amount >= $min_amount ) {
                $max = max( $max, $installments );
            }
        }
        return $max;
    }

    /**
     * Highest number of installments any order can get: the options offered by the Block
     * Checkout field, which is registered once and cannot depend on the cart.
     *
     * @param int    $fixed
     * @param string $variation
     *
     * @return int
     */
    public static function ceiling( int $fixed, string $variation ): int {
        if ( trim( $variation ) === '' ) {
            return self::bound( $fixed );
        }
        return self::max_for_amount( PHP_FLOAT_MAX, $fixed, $variation );
    }

    /**
     * The installments to send for a requested value: within 1 … max_for_amount().
     *
     * @param int    $requested
     * @param float  $amount
     * @param int    $fixed
     * @param string $variation
     *
     * @return int
     */
    public static function allowed( int $requested, float $amount, int $fixed, string $variation ): int {
        return max( 1, min( $requested, self::max_for_amount( $amount, $fixed, $variation ) ) );
    }

    private static function bound( int $value ): int {
        return max( 1, min( self::LIMIT, $value ) );
    }
}
