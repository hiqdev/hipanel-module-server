<?php

declare(strict_types=1);

namespace hipanel\modules\server\tests\unit\forms;

use hipanel\modules\server\forms\AssignHubsForm;
use hipanel\modules\server\models\Binding;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class AssignHubsFormTest extends TestCase
{
    #[DataProvider('submittedRowsProvider')]
    public function testIsLeftBySubmittedForm(bool $expected, array $rows): void
    {
        $binding = new Binding(['base_device_id' => 1, 'switch_id' => 7, 'port' => '10']);

        $this->assertSame($expected, AssignHubsForm::forServer()->isLeftBySubmittedForm($binding, $rows));
    }

    public static function submittedRowsProvider(): iterable
    {
        yield 'another port' => [true, [['id' => '2'], ['id' => '1', 'net2_id' => '7', 'net2_port' => '11']]];
        yield 'another switch' => [true, [['id' => '1', 'net2_id' => '8', 'net2_port' => '10']]];
        yield 'cleared' => [true, [['id' => '1', 'net2_id' => '', 'net2_port' => '']]];
        yield 'the same port' => [false, [['id' => '1', 'net2_id' => '7', 'net2_port' => ' 10 ']]];
        yield 'taken by another link of the device' => [false, [['id' => '1', 'net_id' => '7', 'net_port' => '10', 'net2_id' => '7', 'net2_port' => '11']]];
        yield 'another device' => [false, [['id' => '2', 'net2_id' => '7', 'net2_port' => '11']]];
        yield 'nothing submitted' => [false, []];
    }
}
