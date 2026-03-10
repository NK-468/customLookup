import { LightningElement, api, wire } from 'lwc';
import { getObjectInfo, getPicklistValuesByRecordType } from 'lightning/uiObjectInfoApi';
import OPPORTUNITY_OBJECT from '@salesforce/schema/Opportunity';

const MASTER_RECORD_TYPE_ID = '012000000000000AAA';
const BLUR_CLOSE_DELAY_MS = 150;

export default class OpportunityCountryLookup extends LightningElement {
  @api label = 'Country';
  @api placeholder = 'Search country...';
  @api required = false;
  @api disabled = false;
  @api readOnly = false;
  @api fieldApiName = 'Country__c';

  countryOptions = [];
  searchTerm = '';
  hasFocus = false;
  blurTimeout;
  internalError = '';

  _selection = [];
  _errors = [];

  @api
  get value() {
    return JSON.parse(JSON.stringify(this._selection));
  }

  set value(data) {
    this._selection = this.normalizeSelection(data);
    this.syncSelectionLabelFromOptions();
  }

  @api
  get selection() {
    return JSON.parse(JSON.stringify(this._selection));
  }

  set selection(data) {
    this.value = data;
  }

  @api
  get errors() {
    return this._errors;
  }

  set errors(data) {
    this._errors = Array.isArray(data) ? data : [];
  }

  @api
  getSelection() {
    return this.selection;
  }

  @api
  clearSelection() {
    this._selection = [];
    this.searchTerm = '';
    this.dispatchSelectionEvents();
  }

  @wire(getObjectInfo, { objectApiName: OPPORTUNITY_OBJECT })
  objectInfo;

  get recordTypeId() {
    return this.objectInfo?.data?.defaultRecordTypeId || MASTER_RECORD_TYPE_ID;
  }

  @wire(getPicklistValuesByRecordType, {
    objectApiName: OPPORTUNITY_OBJECT,
    recordTypeId: '$recordTypeId'
  })
  wiredPicklistValues({ data, error }) {
    if (data) {
      const fieldMetadata = data.picklistFieldValues?.[this.fieldApiName];
      if (!fieldMetadata) {
        this.countryOptions = [];
        this.internalError = `Picklist field "${this.fieldApiName}" was not found on Opportunity.`;
        return;
      }

      this.countryOptions = fieldMetadata.values
        .filter((entry) => entry.active !== false)
        .map((entry) => ({
          id: entry.value,
          title: entry.label,
          subtitle: ''
        }));
      this.internalError = '';
      this.syncSelectionLabelFromOptions();
      return;
    }

    if (error) {
      this.countryOptions = [];
      this.internalError = 'Could not load country picklist values.';
    }
  }

  get hasSelection() {
    return this._selection.length > 0;
  }

  get hasResults() {
    return this.searchResults.length > 0;
  }

  get isInputReadonly() {
    return this.readOnly || this.hasSelection;
  }

  get showDropdown() {
    return this.hasFocus && !this.isInputReadonly && !this.disabled;
  }

  get inputValue() {
    return this.hasSelection ? this._selection[0].title : this.searchTerm;
  }

  get searchResults() {
    const normalizedSearch = this.normalize(this.searchTerm);
    if (!normalizedSearch) {
      return this.countryOptions;
    }

    return this.countryOptions.filter((option) => {
      return (
        this.normalize(option.title).includes(normalizedSearch) ||
        this.normalize(option.id).includes(normalizedSearch)
      );
    });
  }

  get comboboxClass() {
    let css = 'slds-combobox slds-dropdown-trigger slds-dropdown-trigger_click';
    if (this.showDropdown) {
      css += ' slds-is-open';
    }
    return css;
  }

  get inputClass() {
    let css = 'slds-input slds-combobox__input';
    if (this.hasSelection) {
      css += ' slds-combobox__input-value';
    }
    if (this.errorList.length > 0) {
      css += ' has-error';
    }
    return css;
  }

  get searchIconClass() {
    return `slds-input__icon slds-input__icon_right ${this.hasSelection ? 'slds-hide' : ''}`;
  }

  get clearSelectionButtonClass() {
    return `slds-button slds-button_icon slds-input__icon slds-input__icon_right ${
      this.hasSelection && !this.readOnly && !this.disabled ? '' : 'slds-hide'
    }`;
  }

  get ariaExpanded() {
    return this.showDropdown ? 'true' : 'false';
  }

  get errorList() {
    const messages = [];

    if (this.internalError) {
      messages.push(this.internalError);
    }

    this._errors.forEach((error) => {
      if (!error) {
        return;
      }

      if (typeof error === 'string') {
        messages.push(error);
        return;
      }

      if (error.message) {
        messages.push(error.message);
      }
    });

    return messages.map((message, index) => ({
      id: `err-${index}`,
      message
    }));
  }

  handleInput(event) {
    this.searchTerm = event.target.value || '';
    this.hasFocus = true;
  }

  handleFocus() {
    if (this.isInputReadonly || this.disabled) {
      return;
    }
    this.hasFocus = true;
  }

  handleBlur() {
    window.clearTimeout(this.blurTimeout);
    this.blurTimeout = window.setTimeout(() => {
      this.hasFocus = false;
    }, BLUR_CLOSE_DELAY_MS);
  }

  preventBlur(event) {
    event.preventDefault();
  }

  handleResultClick(event) {
    window.clearTimeout(this.blurTimeout);

    const selectedValue = event.currentTarget.dataset.recordid;
    const selectedLabel = event.currentTarget.dataset.title;
    if (!selectedValue) {
      return;
    }

    this._selection = [
      {
        id: selectedValue,
        title: selectedLabel || selectedValue,
        subtitle: ''
      }
    ];
    this.searchTerm = '';
    this.hasFocus = false;
    this.dispatchSelectionEvents();
  }

  handleClearSelection() {
    this.clearSelection();
  }

  dispatchSelectionEvents() {
    const selectionCopy = JSON.parse(JSON.stringify(this._selection));
    this.dispatchEvent(new CustomEvent('select', { detail: selectionCopy }));

    const detail = this.hasSelection
      ? { value: this._selection[0].id, label: this._selection[0].title }
      : { value: '', label: '' };

    this.dispatchEvent(new CustomEvent('countrychange', { detail }));
    this.dispatchEvent(new CustomEvent('change', { detail }));
    this._errors = [];
  }

  normalizeSelection(data) {
    if (!data) {
      return [];
    }

    if (Array.isArray(data)) {
      if (data.length === 0) {
        return [];
      }
      return [this.normalizeRecord(data[0])];
    }

    if (typeof data === 'string') {
      if (!data.trim()) {
        return [];
      }
      const matched = this.countryOptions.find((option) => option.id === data);
      return [matched ? { ...matched } : { id: data, title: data, subtitle: '' }];
    }

    if (typeof data === 'object') {
      return [this.normalizeRecord(data)];
    }

    return [];
  }

  normalizeRecord(record) {
    const value = record.id || record.value || '';
    const label = record.title || record.label || value;
    return {
      id: value,
      title: label,
      subtitle: record.subtitle || ''
    };
  }

  syncSelectionLabelFromOptions() {
    if (!this.hasSelection || this.countryOptions.length === 0) {
      return;
    }

    const selectedValue = this._selection[0].id;
    const matched = this.countryOptions.find((option) => option.id === selectedValue);
    if (!matched) {
      return;
    }

    this._selection = [{ ...matched }];
  }

  normalize(value) {
    return (value || '').toString().trim().toLowerCase();
  }
}