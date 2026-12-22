<?php
/**
 * Plugin Name: Wings Charm Visibility
 * Description: Hide selected charms in the Wings designer when a customer chooses a particular base.
 * Version: 1.0.0
 * Requires PHP: 7.4
 * Requires Plugins: woocommerce
 */
defined('ABSPATH') || exit;

final class Wings_Charm_Visibility {
    const SLUG = 'wings-charm-visibility';
    const SAVE_ACTION = 'wings_save_charm_visibility';
    const CAPABILITY = 'manage_woocommerce';
    const META_KEY = '_wings_hidden_charm_product_ids';

    public static function menu() {
        $page = add_submenu_page('woocommerce', 'نمایش چارم‌ها برای هر بیس', 'نمایش چارم‌های بیس', self::CAPABILITY, self::SLUG, array(__CLASS__, 'page'));
        if ($page) add_action('load-' . $page, array(__CLASS__, 'assets'));
    }

    public static function assets() {
        wp_enqueue_style(self::SLUG, plugins_url('admin.css', __FILE__), array(), '1.0.0');
        wp_enqueue_script(self::SLUG, plugins_url('admin.js', __FILE__), array(), '1.0.0', true);
    }

    private static function available() {
        return function_exists('wc_get_products') && class_exists('Wings_Designs') && class_exists('Wings_Charm_Layouts');
    }

    private static function editable_base($product) {
        return $product && $product->is_type(array('simple', 'variable')) &&
            $product->get_status() === 'publish' && current_user_can('edit_post', $product->get_id()) &&
            Wings_Charm_Layouts::get($product) && Wings_Designs::eligible($product);
    }

    private static function product_id($value) {
        if (!is_string($value) && !is_int($value)) return 0;
        return (int) filter_var($value, FILTER_VALIDATE_INT, array('options' => array('min_range' => 1)));
    }

    private static function hidden_ids($base_id) {
        $ids = get_post_meta($base_id, self::META_KEY, true);
        if (!is_array($ids)) return array();
        return array_values(array_unique(array_filter(array_map(array(__CLASS__, 'product_id'), $ids))));
    }

    public static function page() {
        if (!current_user_can(self::CAPABILITY)) return;
        $base_id = self::product_id($_GET['base'] ?? null);
        $notice = isset($_GET['wings_result']) && is_string($_GET['wings_result']) ? sanitize_key(wp_unslash($_GET['wings_result'])) : '';
        $bases = array();
        $charms = array();
        $catalogue_error = '';
        if (!self::available()) {
            $catalogue_error = 'برای مدیریت نمایش چارم‌ها، ووکامرس و Wings Commerce را فعال کنید.';
        } else {
            try {
                $products = wc_get_products(array(
                    'status' => 'publish',
                    'type' => array('simple', 'variable'),
                    'limit' => -1,
                    'orderby' => 'name',
                    'order' => 'ASC',
                ));
                foreach ($products as $product) {
                    if (self::editable_base($product)) {
                        $bases[$product->get_id()] = $product;
                    } elseif ($base_id && Wings_Designs::is_store_charm($product)) {
                        $charms[$product->get_id()] = $product;
                    }
                }
            } catch (RuntimeException $error) {
                $catalogue_error = 'دریافت محصولات انجام نشد. صفحه را دوباره بارگذاری کنید.';
            }
        }
        $selected_base = $bases[$base_id] ?? null;
        $hidden = $selected_base ? array_fill_keys(self::hidden_ids($base_id), true) : array();
        require __DIR__ . '/admin.php';
    }

    private static function redirect($result, $base_id) {
        $url = add_query_arg(array('page' => self::SLUG, 'base' => $base_id, 'wings_result' => $result), admin_url('admin.php'));
        wp_safe_redirect($url);
        exit;
    }

    public static function save() {
        if (!current_user_can(self::CAPABILITY)) {
            wp_die('دسترسی لازم برای تغییر نمایش چارم‌ها را ندارید.', '', array('response' => 403));
        }
        $base_id = self::product_id($_POST['base'] ?? null);
        check_admin_referer(self::SAVE_ACTION . '_' . $base_id);
        if (!self::available() || ($_POST['selection_complete'] ?? '') !== '1') self::redirect('error', $base_id);

        $selection = $_POST['charms'] ?? array();
        if (!is_array($selection)) self::redirect('invalid', $base_id);
        try {
            $base = $base_id ? wc_get_product($base_id) : false;
            if (!self::editable_base($base)) self::redirect('invalid', $base_id);

            $ids = array();
            foreach ($selection as $value) {
                $id = self::product_id($value);
                $charm = $id ? wc_get_product($id) : false;
                if (!$charm || !$charm->is_type(array('simple', 'variable')) ||
                    $charm->get_status() !== 'publish' || !Wings_Designs::is_store_charm($charm)) {
                    self::redirect('invalid', $base_id);
                }
                $ids[$id] = $id;
            }
        } catch (RuntimeException $error) {
            self::redirect('error', $base_id);
        }

        $ids = array_values($ids);
        sort($ids, SORT_NUMERIC);
        if (!update_post_meta($base_id, self::META_KEY, $ids) && self::hidden_ids($base_id) !== $ids) {
            self::redirect('error', $base_id);
        }
        self::redirect('saved', $base_id);
    }

    public static function rest($response, $product) {
        $ids = self::hidden_ids($product->get_id());
        if ($ids) {
            $data = $response->get_data();
            $data['wings_hidden_charm_product_ids'] = $ids;
            $response->set_data($data);
        }
        return $response;
    }
}

add_action('admin_menu', array('Wings_Charm_Visibility', 'menu'));
add_action('admin_post_wings_save_charm_visibility', array('Wings_Charm_Visibility', 'save'));
add_filter('woocommerce_rest_prepare_product_object', array('Wings_Charm_Visibility', 'rest'), 10, 2);
