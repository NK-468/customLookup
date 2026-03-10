import { LightningElement, api } from 'lwc';

export default class CountryLookupDisplay extends LightningElement {
  @api lookupLabel = 'Select Country';
  @api lookupPlaceholder = 'Search country...';
  @api outputLabel = 'Selected Country';
  @api fieldApiName = 'Country__c';
  @api required = false;
  @api disabled = false;

  selectedCountry = '';
  selectedCountryValue = '';

  handleCountryChange(event) {
    const detail = event.detail || {};
    this.selectedCountry = detail.label || detail.value || '';
    this.selectedCountryValue = detail.value || '';

    console.log(this.selectedCountry);
    this.dispatchEvent(
      new CustomEvent('countryselected', {
        detail: {
          label: this.selectedCountry,
          value: this.selectedCountryValue
        }
      })
    );
  }

  @api
  clear() {
    this.selectedCountry = '';
    this.selectedCountryValue = '';

    const lookup = this.template.querySelector('c-opportunity-country-lookup');
    if (lookup && lookup.clearSelection) {
      lookup.clearSelection();
    }
  }
}