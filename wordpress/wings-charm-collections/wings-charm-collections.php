<?php
/**
 * Plugin Name: Wings Charm Collections
 * Description: Curate the five charm collections on the Wings storefront homepage.
 * Version: 1.0.0
 * Requires PHP: 7.4
 * Requires Plugins: woocommerce
 */
defined('ABSPATH') || exit;

final class Wings_Charm_Collections {
    const VERSION = '1.0.0';
    const SLUG = 'wings-charm-collections';
    const SAVE_ACTION = 'wings_save_charm_collection';
    const CAPABILITY = 'manage_woocommerce';
    const LIMIT = 10;
    const COLLECTIONS = array(
        'sea' => 'کنار دریا',
        'garden' => 'طبیعت',
        'love' => 'عشق',
        'night' => 'شب',
        'fruit' => 'هنر و موسیقی',
    );

    public static function menu() {
        $page = add_submenu_page('woocommerce', 'کالکشن‌های چارم صفحهٔ اصلی', 'کالکشن‌های چارم', self::CAPABILITY, self::SLUG, array(__CLASS__, 'page'));
        if ($page) {
            add_action('load-' . $page, array(__CLASS__, 'assets'));
        }
    }

    public static function assets() {
        wp_enqueue_style(self::SLUG, plugins_url('admin.css', __FILE__), array(), self::VERSION);
        wp_enqueue_script(self::SLUG, plugins_url('admin.js', __FILE__), array(), self::VERSION, true);
    }

    private static function option($key) {
        return 'wings_home_charm_collection_' . $key;
    }

    private static function is_charm_label($value) {
        $value = preg_replace('/[\s\x{200C}\x{200D}_-]+/u', '', rawurldecode($value));
        return preg_match('/^(?:چارم(?:ها)?|charms?)$/iu', $value ?? '');
    }

    private static function category_slugs() {
        $terms = get_terms(array('taxonomy' => 'product_cat', 'hide_empty' => false));
        if (is_wp_error($terms)) return $terms;

        $ids = array();
        foreach ($terms as $term) {
            if (!self::is_charm_label($term->name) && !self::is_charm_label($term->slug)) continue;
            $ids[$term->term_id] = true;
            $children = get_term_children($term->term_id, 'product_cat');
            if (is_wp_error($children)) return $children;
            foreach ($children as $id) $ids[$id] = true;
        }

        $slugs = array();
        foreach ($terms as $term) {
            if (isset($ids[$term->term_id])) $slugs[] = $term->slug;
        }
        return $slugs;
    }

    private static function products($ids = null) {
        if (!function_exists('wc_get_products')) {
            return new WP_Error('wings_woocommerce_unavailable', 'ووکامرس در دسترس نیست.', array('status' => 503));
        }
        if ($ids === array()) return array();
        $slugs = self::category_slugs();
        if (is_wp_error($slugs) || !$slugs) return $slugs;

        $args = array(
            'status' => 'publish',
            'type' => array('simple', 'variable'),
            'category' => $slugs,
            'limit' => -1,
            'orderby' => 'name',
            'order' => 'ASC',
        );
        if ($ids !== null) $args['include'] = $ids;

        $products = array();
        foreach (wc_get_products($args) as $product) {
            if (get_post_field('post_password', $product->get_id(), 'raw') === '') {
                $products[$product->get_id()] = $product;
            }
        }
        return $products;
    }

    private static function image($product) {
        $id = $product->get_image_id();
        $image = $id ? wp_get_attachment_image_url($id, 'woocommerce_thumbnail') : '';
        $artwork = apply_filters('wings_design_charm_artwork', array('image' => $image ?: ''), $product);
        return esc_url_raw($artwork['image'] ?? '', array('https', 'http'));
    }

    public static function page() {
        if (!current_user_can(self::CAPABILITY)) return;
        $products = self::products();
        if (is_wp_error($products)) {
            echo '<div class="wrap" dir="rtl"><h1>کالکشن‌های چارم صفحهٔ اصلی</h1><p>دریافت چارم‌ها از ووکامرس انجام نشد.</p></div>';
            return;
        }
        $catalogue = array();
        foreach ($products as $id => $product) {
            $catalogue[] = array('id' => $id, 'name' => $product->get_name(), 'sku' => $product->get_sku(), 'image' => self::image($product));
        }
        $active = isset($_GET['collection']) && is_string($_GET['collection']) ? sanitize_key(wp_unslash($_GET['collection'])) : '';
        if (!isset(self::COLLECTIONS[$active])) $active = 'sea';
        $saved = get_option(self::option($active), null);
        $notice = isset($_GET['wings_result']) && is_string($_GET['wings_result']) ? sanitize_key(wp_unslash($_GET['wings_result'])) : '';
        require __DIR__ . '/admin.php';
    }

    private static function redirect($result, $key = '') {
        $url = add_query_arg(array('page' => self::SLUG, 'wings_result' => $result, 'collection' => $key), admin_url('admin.php'));
        wp_safe_redirect($url);
        exit;
    }

    public static function save() {
        if (!current_user_can(self::CAPABILITY)) {
            wp_die('دسترسی لازم برای ویرایش کالکشن‌ها را ندارید.', '', array('response' => 403));
        }

        $key = $_POST['collection'] ?? '';
        if (!is_string($key) || !isset(self::COLLECTIONS[$key])) self::redirect('invalid');
        check_admin_referer(self::SAVE_ACTION . '_' . $key);

        $selection = $_POST['products'] ?? null;
        if (!is_string($selection)) self::redirect('invalid', $key);
        $selection = wp_unslash($selection);
        if (!preg_match('/\A(?:[1-9][0-9]*(?:,[1-9][0-9]*)*)?\z/', $selection)) self::redirect('invalid', $key);

        $ids = $selection === '' ? array() : array_map('intval', explode(',', $selection));
        if (count($ids) > self::LIMIT || count(array_unique($ids)) !== count($ids)) self::redirect('invalid', $key);

        $products = self::products($ids);
        if (is_wp_error($products) || array_diff($ids, array_keys($products))) self::redirect('invalid', $key);

        $option = self::option($key);
        if (!update_option($option, $ids, false) && get_option($option, null) !== $ids) {
            self::redirect('error', $key);
        }
        self::redirect('saved', $key);
    }

    public static function rest_routes() {
        register_rest_route('wings-charm-collections/v1', '/collections', array(
            'methods' => WP_REST_Server::READABLE,
            'callback' => array(__CLASS__, 'rest_collections'),
            'permission_callback' => '__return_true',
        ));
    }

    public static function rest_collections() {
        $selections = array();
        $ids = array();
        foreach (self::COLLECTIONS as $key => $label) {
            $saved = get_option(self::option($key), null);
            if (!is_array($saved)) continue;
            $selections[$key] = $saved;
            $ids = array_merge($ids, $saved);
        }
        $products = self::products(array_values(array_unique($ids)));
        if (is_wp_error($products)) return $products;

        $entries = array();
        foreach ($products as $id => $product) {
            $entries[$id] = array(
                'id' => $id,
                'name' => $product->get_name(),
                'slug' => rawurldecode($product->get_slug()),
                'image' => self::image($product),
            );
        }
        $collections = array();
        foreach ($selections as $key => $saved) {
            $collections[$key] = array();
            foreach ($saved as $id) {
                if (isset($entries[$id])) $collections[$key][] = $entries[$id];
            }
        }
        return rest_ensure_response(array('collections' => (object) $collections));
    }
}

add_action('admin_menu', array('Wings_Charm_Collections', 'menu'));
add_action('admin_post_' . Wings_Charm_Collections::SAVE_ACTION, array('Wings_Charm_Collections', 'save'));
add_action('rest_api_init', array('Wings_Charm_Collections', 'rest_routes'));
