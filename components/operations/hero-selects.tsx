import { isOperationPath } from "../../lib/operation-routing";
import { PluginManagement } from "./PluginManagement";
import { useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { DateRangePicker, ListBox, RangeCalendar, Select } from '@heroui/react';
import { parseDate } from '@internationalized/date';
import { I18nProvider } from 'react-aria';
import { Dialog, Group } from 'react-aria-components';

type Option = [value: string, label: string];
type SelectHost = { element: HTMLElement; root: Root };
const mounted = new Map<HTMLElement, SelectHost>();

function OperationsSelect({ initialValue, onValueChange, label, options }: { initialValue: string; onValueChange: (value: string) => void; label: string; options: Option[] }) {
  const [value, setValue] = useState(initialValue);
  return <Select aria-label={label} selectedKey={`option:${value}`} onSelectionChange={key => {
    if (key === null) return;
    const next = String(key).slice('option:'.length);
    setValue(next);
    onValueChange(next);
  }} className="operations-hero-select">
    <Select.Trigger className="operations-select-trigger"><Select.Value /><Select.Indicator /></Select.Trigger>
    <Select.Popover className="operations-select-popover" placement="bottom start" offset={5}>
      <ListBox aria-label={label}>{options.map(([key, text]) => <ListBox.Item id={`option:${key}`} key={key} textValue={text} className="operations-select-option">{text}<ListBox.ItemIndicator /></ListBox.Item>)}</ListBox>
    </Select.Popover>
  </Select>;
}

function OperationsDateRange({ initialStart, initialEnd, onValueChange }: { initialStart: string; initialEnd: string; onValueChange: (start: string, end: string) => void }) {
  const [value, setValue] = useState({ start: parseDate(initialStart), end: parseDate(initialEnd) });
  return <I18nProvider locale="zh-CN"><DateRangePicker aria-label="时间范围" value={value} onChange={range => {
    if (!range) return;
    setValue(range);
    onValueChange(range.start.toString(), range.end.toString());
  }} className="operations-date-range">
    <Group><DateRangePicker.Trigger className="operations-date-range-trigger" aria-label={`时间范围：${value.start} 至 ${value.end}`}>
      <span>{value.start.toString()}</span><span className="operations-date-range-separator">—</span><span>{value.end.toString()}</span><DateRangePicker.TriggerIndicator />
    </DateRangePicker.Trigger></Group>
    <DateRangePicker.Popover className="operations-date-range-popover" placement="bottom start" offset={6}>
      <Dialog aria-label="选择反馈时间范围">
        <RangeCalendar aria-label="反馈日期范围" firstDayOfWeek="mon">
          <RangeCalendar.Header><RangeCalendar.NavButton slot="previous" /><RangeCalendar.Heading /><RangeCalendar.NavButton slot="next" /></RangeCalendar.Header>
          <RangeCalendar.Grid>
            <RangeCalendar.GridHeader>{day => <RangeCalendar.HeaderCell>{day}</RangeCalendar.HeaderCell>}</RangeCalendar.GridHeader>
            <RangeCalendar.GridBody>{date => <RangeCalendar.Cell date={date} />}</RangeCalendar.GridBody>
          </RangeCalendar.Grid>
        </RangeCalendar>
        <p className="operations-date-range-hint">请选择开始和结束日期</p>
      </Dialog>
    </DateRangePicker.Popover>
  </DateRangePicker></I18nProvider>;
}

function unmount() {
  for (const { root } of mounted.values()) root.unmount();
  mounted.clear();
}

function mount() {
  for (const [element, { root }] of mounted) {
    if (!element.isConnected) { root.unmount(); mounted.delete(element); }
  }
  document.querySelectorAll<HTMLElement>('[data-hero-select], [data-hero-date-range], [data-plugin-management]').forEach(element => {
    if (mounted.has(element)) return;
    if (element.hasAttribute('data-plugin-management')) { const root=createRoot(element); mounted.set(element,{element,root});root.render(<PluginManagement/>);return; }
    if (element.hasAttribute('data-hero-date-range')) {
      const start = element.parentElement?.querySelector<HTMLInputElement>('input[name="start"]');
      const end = element.parentElement?.querySelector<HTMLInputElement>('input[name="end"]');
      if (!start || !end) return;
      const root = createRoot(element);
      mounted.set(element, { element, root });
      root.render(<OperationsDateRange initialStart={start.value} initialEnd={end.value} onValueChange={(from, to) => {
        start.value = from;
        end.value = to;
        end.dispatchEvent(new Event('change', { bubbles: true }));
      }} />);
      return;
    }
    const input = element.previousElementSibling;
    if (!(input instanceof HTMLInputElement)) return;
    const options = JSON.parse(element.dataset.options || '[]') as Option[];
    const root = createRoot(element);
    mounted.set(element, { element, root });
    root.render(<OperationsSelect initialValue={input.value} label={element.dataset.label || ''} options={options} onValueChange={next => {
      input.value = next;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }} />);
  });
}

declare global {
  interface Window {
    operationRouteHelpers: { isOperationPath: typeof isOperationPath };
    operationHeroSelects: { mount: typeof mount; unmount: typeof unmount };
  }
}
window.operationRouteHelpers = { isOperationPath };
window.operationHeroSelects = { mount, unmount };
mount();
