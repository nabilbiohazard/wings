<?php
define('ABSPATH', __DIR__);

final class WP_Error {}
final class TestRedirect extends RuntimeException {}
final class TestCharm {
    public $id;
    public $category;
    public $status;

    public function __construct($id, $category, $status = 'publish') {
        $this->id = $id;
        $this->category = $category;
        $this->status = $status;
    }

    public function get_id() { return $this->id; }
    public function get_name() { return 'چارم ' . $this->id; }
    public function get_slug() { return rawurlencode('چارم-' . $this->id); }
    public function get_sku() { return 'CHR-' . $this->id; }
    public function get_image_id() { return $this->id; }
}

$options = array();
$products = array(new TestCharm(11, 'charms'), new TestCharm(12, 'sea-charms'), new TestCharm(13, 'rings'), new TestCharm(14, 'charms', 'draft'));

function add_action($name, $handler) {}
function is_wp_error($value) { return $value instanceof WP_Error; }
function get_terms($args) {
    return array(
        (object) array('term_id' => 1, 'name' => 'چارم‌ها', 'slug' => 'charms'),
        (object) array('term_id' => 2, 'name' => 'دریایی', 'slug' => 'sea-charms'),
        (object) array('term_id' => 3, 'name' => 'انگشتر', 'slug' => 'rings'),
    );
}
function get_term_children($id, $taxonomy) { return $id === 1 ? array(2) : array(); }
function wc_get_products($args) {
    return array_filter($GLOBALS['products'], function ($product) use ($args) {
        return $product->status === $args['status'] && in_array($product->category, $args['category'], true) &&
            (!isset($args['include']) || in_array($product->id, $args['include'], true));
    });
}
function get_option($key, $default) { return $GLOBALS['options'][$key] ?? $default; }
function update_option($key, $value, $autoload) { $GLOBALS['options'][$key] = $value; return true; }
function wp_unslash($value) { return stripslashes($value); }
function current_user_can($permission) { return $permission === 'manage_woocommerce'; }
function check_admin_referer($action) { check($action === 'wings_save_charm_collection_' . $_POST['collection'], 'nonce tied to collection'); }
function wp_safe_redirect($url) { throw new TestRedirect($url); }
function admin_url($path) { return '/wp-admin/' . $path; }
function add_query_arg($args, $url) { return $url . '?' . http_build_query($args); }
function get_post_field($key, $id, $context) { return ''; }
function wp_get_attachment_image_url($id, $size) { return 'https://store.example/images/' . $id . '.webp'; }
function apply_filters($hook, $value, $product) { return $value; }
function esc_url_raw($url, $protocols) { return $url; }
function rest_ensure_response($data) { return $data; }
function number_format_i18n($number) { return (string) $number; }
function esc_html($text) { return htmlspecialchars($text, ENT_QUOTES, 'UTF-8'); }
function esc_attr($text) { return esc_html($text); }
function esc_url($url) { return esc_html($url); }
function wp_nonce_field($action) {}
function wp_json_encode($value, $flags) { return json_encode($value, $flags); }

function check($condition, $message) {
    if (!$condition) throw new RuntimeException($message);
}

function save_selection($key, $input, $expected) {
    $_POST = array('collection' => $key, 'products' => $input);
    try {
        Wings_Charm_Collections::save();
    } catch (TestRedirect $redirect) {
        parse_str(parse_url($redirect->getMessage(), PHP_URL_QUERY), $params);
        check($params['wings_result'] === $expected, 'unexpected status for selection ' . $input);
        return;
    }
    throw new RuntimeException('save must redirect');
}

require __DIR__ . '/../wordpress/wings-charm-collections/wings-charm-collections.php';

check((array) Wings_Charm_Collections::rest_collections()['collections'] === array(), 'unconfigured collections are absent');
save_selection('sea', '12,11', 'saved');
save_selection('garden', '', 'saved');
save_selection('sea', '11,11', 'invalid');
save_selection('sea', '13', 'invalid');
save_selection('sea', '14', 'invalid');

$collections = Wings_Charm_Collections::rest_collections()['collections'];
check(array_column($collections->sea, 'id') === array(12, 11), 'selection keeps its order');
check($collections->sea[0]['slug'] === 'چارم-12', 'product slug is decoded');
check($collections->sea[0]['image'] === 'https://store.example/images/12.webp', 'product image comes from WooCommerce');
check($collections->garden === array() && !isset($collections->love), 'saved empty collection is distinguishable');
$products[1]->status = 'draft';
check(array_column(Wings_Charm_Collections::rest_collections()['collections']->sea, 'id') === array(11), 'unpublished charms are dropped');

ob_start();
Wings_Charm_Collections::page();
$admin = ob_get_clean();
check(strpos($admin, 'id="wings-charm-catalogue"') !== false && strpos($admin, 'CHR-11') !== false, 'admin renders WooCommerce catalogue');
check(strpos($admin, 'CHR-13') === false && strpos($admin, 'CHR-14') === false, 'admin excludes other categories and drafts');

echo "Wings charm collections passed.\n";
