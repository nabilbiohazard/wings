<?php
/**
 * Plugin Name: Wings Charm Anchor
 * Description: Prepare transparent charm artwork and set its attachment point for the Wings designer.
 * Version: 1.0.3
 * Requires PHP: 7.4
 * Requires Plugins: woocommerce
 */
defined('ABSPATH') || exit;

final class Wings_Charm_Anchor {
    const VERSION = '1.0.3';
    const KEY = '_wings_charm_artwork';
    const SIZE = 1024;
    const DESIGNER_ANCHOR = array('x' => 50, 'y' => 30);
    const SCALE = array('min' => 25, 'max' => 200, 'default' => 100);

    public static function menu() {
        $page = add_submenu_page('woocommerce', 'Charm Anchor', 'Charm Anchor', 'edit_products', 'wings-charm-anchor', array(__CLASS__, 'page'));
        if ($page) add_action('load-' . $page, array(__CLASS__, 'assets'));
    }

    public static function assets() {
        wp_enqueue_media();
        wp_enqueue_style('wings-charm-anchor', plugins_url('assets/editor.css', __FILE__), array(), self::VERSION);
        wp_enqueue_script('wings-charm-anchor', plugins_url('assets/editor.js', __FILE__), array('media-editor'), self::VERSION, true);
    }

    private static function editable($product) {
        return $product && current_user_can('edit_post', $product->get_id()) &&
            (!$product->is_type('variation') || current_user_can('edit_post', $product->get_parent_id()));
    }

    private static function record($product_id) {
        $saved = get_post_meta($product_id, self::KEY, true);
        if (!is_array($saved) || empty($saved['media']) || get_post_mime_type($saved['media']) !== 'image/webp') return null;
        $image = wp_get_attachment_url($saved['media']);
        if (!$image) return null;
        $featured = (int) ($saved['featured'] ?? 0);
        if ($featured && get_post_mime_type($featured) !== 'image/webp') $featured = 0;
        return array(
            'media' => (int) $saved['media'],
            'image' => $image,
            'attachment' => array('x' => (float) $saved['x'], 'y' => (float) $saved['y']),
            'featured' => $featured,
            'scale' => (int) ($saved['scale'] ?? self::SCALE['default']),
        );
    }

    public static function artwork($original, $product) {
        $id = $product->get_id();
        $saved = self::record($id);
        if (!$saved) return $original;
        if ($saved['featured']) {
            if ((int) get_post_thumbnail_id($id) !== $saved['featured']) return $original;
            $image = wp_get_attachment_image_url($saved['featured'], 'full');
            return $image ? array('image' => $image, 'attachment' => self::DESIGNER_ANCHOR) : $original;
        }
        return array('image' => $saved['image'], 'attachment' => $saved['attachment']);
    }

    public static function rest($response, $product) {
        $artwork = self::artwork(null, $product);
        if ($artwork) {
            $data = $response->get_data();
            $data['wings_charm_artwork'] = $artwork;
            $response->set_data($data);
        }
        return $response;
    }

    public static function page() {
        if (!current_user_can('edit_products')) return;
        if (!class_exists('Wings_Commerce') || version_compare(Wings_Commerce::VERSION, '1.3.2', '<')) {
            echo '<div class="wrap"><h1>Charm Anchor</h1><p>Activate Wings Commerce 1.3.2 or newer to use the editor.</p></div>';
            return;
        }
        if (!current_user_can('upload_files')) {
            echo '<div class="wrap"><h1>Charm Anchor</h1><p>Your account needs permission to upload images.</p></div>';
            return;
        }
        $charms = array();
        try {
            foreach (Wings_Designs::prices()['charms'] as $row) {
                $id = $row['product_id'];
                $product = wc_get_product($id);
                if (!self::editable($product)) continue;
                $saved = self::record($id);
                $charms[] = array('id' => $id, 'name' => $row['name']) + ($saved ?: array(
                    'image' => $row['image'], 'attachment' => $row['attachment'], 'media' => 0, 'featured' => 0, 'scale' => self::SCALE['default'],
                ));
            }
        } catch (RuntimeException $error) {
            echo '<div class="wrap"><h1>Charm Anchor</h1><p>The charm catalogue could not be loaded. Refresh to try again.</p></div>';
            return;
        }
        $url = add_query_arg('action', 'wings_charm_anchor_save', admin_url('admin-ajax.php'));
        $config = array('url' => $url, 'nonce' => wp_create_nonce('wings_charm_anchor'), 'size' => self::SIZE, 'designerAnchor' => self::DESIGNER_ANCHOR, 'scale' => self::SCALE, 'charms' => $charms);
        require __DIR__ . '/editor.php';
    }

    private static function upload($field, $product_id) {
        $upload = $_FILES[$field];
        $path = $upload['tmp_name'] ?? null;
        $image = is_string($path) && is_uploaded_file($path) ? @getimagesize($path) : false;
        if (!$image || $image['mime'] !== 'image/webp' || $image[0] !== self::SIZE || $image[1] !== self::SIZE || $upload['size'] > 5 * 1024 * 1024) {
            return new WP_Error('wings_invalid_webp', 'Upload a 1024 × 1024 WebP under 5 MB.');
        }
        require_once ABSPATH . 'wp-admin/includes/file.php';
        require_once ABSPATH . 'wp-admin/includes/media.php';
        require_once ABSPATH . 'wp-admin/includes/image.php';
        return media_handle_upload($field, $product_id, array(), array('test_form' => false, 'mimes' => array('webp' => 'image/webp')));
    }

    private static function apply_image($id, $current, $record) {
        $lock = 'wings_charm_anchor_save_' . $id;
        if (!add_option($lock, 1, '', false)) return 409;
        try {
            wp_cache_delete($id, 'post_meta');
            if (self::record($id) !== $current) return 409;
            $old_thumbnail = (int) get_post_thumbnail_id($id);
            $featured = $record['featured'];
            if ($old_thumbnail !== $featured) {
                set_post_thumbnail($id, $featured);
                if ((int) get_post_thumbnail_id($id) !== $featured) {
                    if ($old_thumbnail) set_post_thumbnail($id, $old_thumbnail);
                    return 500;
                }
            }
            if (!update_post_meta($id, self::KEY, $record) && get_post_meta($id, self::KEY, true) !== $record) {
                if ($old_thumbnail) set_post_thumbnail($id, $old_thumbnail);
                else delete_post_thumbnail($id);
                return 500;
            }
            return 200;
        } finally {
            delete_option($lock);
        }
    }

    public static function session_expired() {
        wp_send_json_error(array('message' => 'Your WordPress session expired. Sign in again and refresh this editor.'), 403);
    }

    public static function save() {
        // The AJAX action is in the URL so WordPress can route the request even if PHP discards the POST body.
        $post_limit = wp_convert_hr_to_bytes(ini_get('post_max_size'));
        if ($post_limit > 0 && (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > $post_limit && empty($_POST)) {
            wp_send_json_error(array('message' => 'The WebP upload exceeds the server limit.'), 413);
        }
        if (false === check_ajax_referer('wings_charm_anchor', 'nonce', false)) self::session_expired();
        $id = isset($_POST['product']) && is_string($_POST['product']) ? absint($_POST['product']) : 0;
        $product = $id && function_exists('wc_get_product') ? wc_get_product($id) : false;
        if (!current_user_can('upload_files') || !self::editable($product) || !class_exists('Wings_Designs') ||
            !$product->is_type(array('simple', 'variation')) || !Wings_Designs::is_store_charm($product)) {
            wp_send_json_error(array('message' => 'You cannot edit this charm.'), 403);
        }
        $coordinates = array();
        foreach (array('x', 'y') as $axis) {
            $value = $_POST[$axis] ?? null;
            if (!is_string($value) || !is_numeric($value) || !is_finite((float) $value) || $value < 0 || $value > 100) {
                wp_send_json_error(array('message' => 'The anchor must be inside the artwork.'), 400);
            }
            $coordinates[$axis] = round((float) $value, 4);
        }
        $scale = $_POST['scale'] ?? null;
        if (!is_string($scale) || !ctype_digit($scale) || (int) $scale < self::SCALE['min'] || (int) $scale > self::SCALE['max']) {
            wp_send_json_error(array('message' => 'Choose a valid charm size.'), 400);
        }
        $scale = (int) $scale;
        $current = self::record($id);
        $previous = isset($_POST['media']) && is_string($_POST['media']) ? absint($_POST['media']) : -1;
        $previous_featured = isset($_POST['featured']) && is_string($_POST['featured']) ? absint($_POST['featured']) : -1;
        if ($previous !== ($current['media'] ?? 0) || $previous_featured !== ($current['featured'] ?? 0)) {
            wp_send_json_error(array('message' => 'The artwork changed in another editor. Refresh and try again.'), 409);
        }
        $new_artwork = isset($_FILES['artwork']);
        $new_thumbnail = isset($_FILES['product_image']);
        if ((!$previous && !$new_artwork) ||
            (!$new_thumbnail && (!$previous_featured || $new_artwork || $coordinates !== $current['attachment'] || $scale !== $current['scale']))) {
            wp_send_json_error(array('message' => 'Choose an image and save it with its alignment.'), 400);
        }
        foreach (array('artwork', 'product_image') as $field) {
            $upload = $_FILES[$field] ?? array();
            if (($upload['error'] ?? null) === UPLOAD_ERR_INI_SIZE || ($upload['size'] ?? 0) > 5 * 1024 * 1024) {
                wp_send_json_error(array('message' => 'The WebP upload exceeds the server limit.'), 413);
            }
        }
        $media = $previous;
        if ($new_artwork) {
            $media = self::upload('artwork', $id);
            if (is_wp_error($media)) wp_send_json_error(array('message' => $media->get_error_message()), 400);
        }
        $featured = $previous_featured;
        if ($new_thumbnail) {
            $featured = self::upload('product_image', $id);
            if (is_wp_error($featured)) {
                if ($new_artwork) wp_delete_attachment($media, true);
                wp_send_json_error(array('message' => $featured->get_error_message()), 400);
            }
        }
        $record = array('media' => $media, 'featured' => $featured, 'scale' => $scale) + $coordinates;
        $status = self::apply_image($id, $current, $record);
        if ($status !== 200) {
            if ($new_artwork) wp_delete_attachment($media, true);
            if ($new_thumbnail) wp_delete_attachment($featured, true);
            $message = $status === 409
                ? 'The artwork changed in another editor. Refresh and try again.'
                : 'The product image could not be updated. Try again.';
            wp_send_json_error(array('message' => $message), $status);
        }
        wc_delete_product_transients($product->get_parent_id() ?: $id);
        wp_send_json_success(self::record($id));
    }
}

add_action('admin_menu', array('Wings_Charm_Anchor', 'menu'));
add_action('wp_ajax_wings_charm_anchor_save', array('Wings_Charm_Anchor', 'save'));
add_action('wp_ajax_nopriv_wings_charm_anchor_save', array('Wings_Charm_Anchor', 'session_expired'));
add_filter('wings_design_charm_artwork', array('Wings_Charm_Anchor', 'artwork'), 10, 2);
add_filter('woocommerce_rest_prepare_product_object', array('Wings_Charm_Anchor', 'rest'), 10, 2);
add_filter('woocommerce_rest_prepare_product_variation_object', array('Wings_Charm_Anchor', 'rest'), 10, 2);
