<?php
require __DIR__ . '/wordpress-commerce.php';

// Category rules must also hold for direct API requests.
$standardLayout = $GLOBALS['product_layouts'][10];
foreach (array('necklace' => 'گردنبند', 'bracelet' => 'دستبند') as $kind => $label) {
    $GLOBALS['product_terms'][10] = array(
        (object) array('term_id'=>200,'name'=>$label,'slug'=>urlencode($label)),
        (object) array('term_id'=>201,'name'=>$label.'-تک-چارم','slug'=>urlencode($label.'-تک-چارم')));
    $single = $design;
    $single['charms'] = array($design['charms'][0]);
    $anchor = $kind === 'necklace' ? array('x'=>300,'y'=>578,'rotation'=>0) : array('x'=>298,'y'=>472,'rotation'=>0);
    $GLOBALS['product_layouts'][10] = array_merge($standardLayout, array('maxCharms' => 1, 'slots' => array($anchor)));
    $single['charms'][0] = array_merge($single['charms'][0], $anchor);
    $clean = Wings_Designs::clean($single, $GLOBALS['products'][10], 1);
    check(count($clean['snapshot']['charms'])===1 && $clean['snapshot']['charms'][0]['x']===(float) $anchor['x'], $kind.' single charm uses the fixed anchor');
    check(count($clean['snapshot']['product']['categories'])===2, $kind.' category data survives order snapshots');
    $multiple = $single; $multiple['charms'][] = array_merge($single['charms'][0], array('instanceId'=>'extra-charm'));
    rejected(function()use($multiple){Wings_Designs::clean($multiple, $GLOBALS['products'][10], 1);},409,$kind.' single charm rejects extra charms');
    $moved = $single; $moved['charms'][0]['y'] -= 30;
    rejected(function()use($moved){Wings_Designs::clean($moved, $GLOBALS['products'][10], 1);},409,$kind.' single charm rejects a forged placement');
    $GLOBALS['product_terms'][10] = array($GLOBALS['product_terms'][10][0]);
    $GLOBALS['product_layouts'][10] = $standardLayout;
    $clean = Wings_Designs::clean($design, $GLOBALS['products'][10], 1)['snapshot']['charms'];
    check(count($clean)===2, $kind.' ordinary category still supports multiple charms');
    check(array_column($clean, 'x')===array(300.25, 95.0), $kind.' keeps both charm attachment positions');
    check(array_column($clean, 'rotation')===($kind === 'necklace' ? array(0, 0) : array(-27.5, 180.0)),
        $kind.' uses the correct angles at off-center attachment points');
}
$GLOBALS['product_terms'][10] = array((object) array('term_id'=>202,'name'=>'','slug'=>urlencode('گوش-واره')));
$clean = Wings_Designs::clean($design, $GLOBALS['products'][10], 1)['snapshot']['charms'];
check(array_column($clean, 'x') === array(300.25, 95.0), 'Earrings keep both charm attachment positions');
check(array_column($clean, 'rotation') === array(0, 0), 'Earrings keep charms upright with and without a configured slot angle');
unset($GLOBALS['product_terms'][10]);

// Storefront data is advisory. Preparation and checkout read current product tags.
$GLOBALS['product_tags'][10] = array((object) array('name'=>'چارم های میانی میخورن','slug'=>'base-compatibility'));
$GLOBALS['product_tags'][40] = array((object) array('name'=>'Internal','slug'=>'middel-charm'));
$GLOBALS['product_tags'][44] = array((object) array('name'=>'Internal','slug'=>rawurlencode('چارم-های-ميانی')));
$single = $design;
$single['charms'] = array($design['charms'][0]);
$mixed = $design;
$mixed['charms'][0]['charm'] = array('id'=>'woo-40', 'middleCharm'=>false);
$mixed['charms'][1]['charm'] = array('id'=>'woo-42');
$clean = Wings_Designs::clean($mixed, $GLOBALS['products'][10], 1);
check(array_column(array_column($clean['snapshot']['charms'], 'charm'), 'product_id') === array(40, 42), 'Tagged base accepts middle and hanging charms in the same design');
check(strpos(wp_json_encode($clean['snapshot']), 'middel-charm') === false, 'Compatibility tag is omitted from the order snapshot');
unset($GLOBALS['product_tags'][10]);
$input = array('id'=>10,'quantity'=>1,'design'=>$mixed);
$error = call_route('designs/prepare', 'POST', $input);
check(status($error) === 409 && strpos($error->message, 'سازگار نیست') !== false, 'Design preparation rejects a middle charm for an untagged base even with a false client flag');
rejected(function() use ($input) {private_call('clean_items', array($input));}, 409, 'Checkout rejects saved designs with incompatible charms');
$single['charms'][0]['charm'] = array('id'=>'woo-43');
rejected(function() use ($single) {Wings_Designs::clean($single, $GLOBALS['products'][10], 1);}, 409, 'A middle charm variation inherits the restriction from its parent product tag');
$single['charms'][0]['charm'] = array('id'=>'woo-42');
$clean = Wings_Designs::clean($single, $GLOBALS['products'][10], 1);
check($clean['snapshot']['charms'][0]['charm']['product_id'] === 42, 'Regular bases can use untagged charms');

$GLOBALS['product_featured_images'][10] = 90;
$base = $GLOBALS['products'][10];
$custom = Wings_Charm_Layouts::get($base);
check($custom['image'] === $standardLayout['image'], 'Existing design image takes precedence over the new main product photo');
$GLOBALS['product_layouts'][10]['image'] = '';
$fallback = Wings_Charm_Layouts::get($base);
check($fallback['image'] === 'https://store.example/images/90.png' && $fallback['slots'] === $custom['slots'], 'Blank design image uses the main product photo with existing slots');
$GLOBALS['product_featured_images'][10] = 91;
check(Wings_Charm_Layouts::get($base)['image'] === 'https://store.example/images/91.png', 'Fallback follows changes to the main product photo');
$single['product']['image'] = $fallback['image'];
rejected(function() use ($single, $base) {Wings_Designs::clean($single, $base, 1);}, 409, 'Checkout rejects a design based on the previous fallback image');
$single['product']['image'] = 'https://store.example/images/91.png';
$clean = Wings_Designs::clean($single, $base, 1);
check($clean['snapshot']['product']['image'] === $single['product']['image'], 'Checkout snapshots the image used on the design canvas');

echo "\n".$passed." total WordPress checks passed.\n";
