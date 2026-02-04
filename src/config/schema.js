/**
 * Field Schema Definition
 * Defines all 54 fields with their types, aliases, and normalization rules
 */

module.exports = {
  fields: {
    make: {
      type: 'string',
      aliases: ['make', 'manufacturer', 'brand', 'mfr', 'made by'],
      normalize: 'trim'
    },
    model_No: {
      type: 'string',
      aliases: ['model', 'model no', 'model number', 'model#', 'model num'],
      normalize: 'trim'
    },
    serial_No: {
      type: 'string',
      aliases: ['serial', 'serial no', 'serial number', 's/n', 'sn', 'serial#'],
      normalize: 'trim'
    },
    asset_Manufactures_Serial_No: {
      type: 'string',
      aliases: ['asset manufacturer serial', 'mfr serial', 'manufacturer serial number'],
      normalize: 'trim'
    },
    current_Status: {
      type: 'string',
      aliases: ['status', 'current status', 'asset status'],
      normalize: 'lowercase'
    },
    installation_Date: {
      type: 'date',
      aliases: ['installation date', 'installed on', 'install date', 'commissioned', 'commission date'],
      normalize: 'date'
    },
    under_Warranty: {
      type: 'boolean',
      aliases: ['under warranty', 'warranty status', 'in warranty'],
      normalize: 'boolean',
      derived: true
    },
    warranty_Period: {
      type: 'number',
      aliases: ['warranty period', 'warranty duration', 'warranty months'],
      normalize: 'number',
      unit: 'months'
    },
    end_Of_Warranty: {
      type: 'date',
      aliases: ['warranty end', 'end of warranty', 'warranty expiry', 'warranty expires'],
      normalize: 'date',
      derived: true
    },
    covered_Under_AMC_Contract: {
      type: 'boolean',
      aliases: ['amc coverage', 'covered under amc', 'amc contract', 'under amc contract'],
      normalize: 'boolean'
    },
    end_Of_AMC_Contract: {
      type: 'date',
      aliases: ['amc end', 'end of amc', 'amc expiry', 'amc expires', 'amc contract end'],
      normalize: 'date'
    },
    specification1: {
      type: 'string',
      aliases: ['specification 1', 'spec 1', 'spec1'],
      normalize: 'trim'
    },
    specification2: {
      type: 'string',
      aliases: ['specification 2', 'spec 2', 'spec2'],
      normalize: 'trim'
    },
    specification3: {
      type: 'string',
      aliases: ['specification 3', 'spec 3', 'spec3'],
      normalize: 'trim'
    },
    zone: {
      type: 'string',
      aliases: ['zone', 'area zone', 'location zone'],
      normalize: 'trim'
    },
    specified_area_in_branch_sqft: {
      type: 'number',
      aliases: ['area', 'branch area', 'specified area', 'area in sqft', 'sqft'],
      normalize: 'number',
      unit: 'sqft'
    },
    far_no: {
      type: 'string',
      aliases: ['far no', 'far number', 'far#', 'far'],
      normalize: 'trim'
    },
    ac_type: {
      type: 'string',
      aliases: ['ac type', 'air conditioner type', 'type of ac', 'aircon type'],
      normalize: 'trim'
    },
    serial_number: {
      type: 'string',
      aliases: ['serial number', 'sn', 's/n', 'serial#'],
      normalize: 'trim'
    },
    energy_rating: {
      type: 'string',
      aliases: ['energy rating', 'star rating', 'efficiency rating', 'bee rating'],
      normalize: 'trim'
    },
    power_consumption: {
      type: 'number',
      aliases: ['power consumption', 'power', 'wattage', 'watts', 'power rating'],
      normalize: 'number',
      unit: 'watts'
    },
    voltage_phase: {
      type: 'string',
      aliases: ['voltage', 'phase', 'voltage phase', 'volt phase'],
      normalize: 'trim'
    },
    capacity_tonnage_hp: {
      type: 'number',
      aliases: ['capacity', 'tonnage', 'ton', 'hp', 'horsepower', 'tr'],
      normalize: 'number',
      unit: 'ton'
    },
    installed_location_at_branch: {
      type: 'string',
      aliases: ['location', 'installed location', 'installation location', 'branch location'],
      normalize: 'trim'
    },
    commission_date: {
      type: 'date',
      aliases: ['commission date', 'commissioned on', 'commissioning date'],
      normalize: 'date'
    },
    purchase_cost: {
      type: 'number',
      aliases: ['cost', 'purchase cost', 'price', 'purchase price', 'amount'],
      normalize: 'number',
      unit: 'currency'
    },
    vendor_name: {
      type: 'string',
      aliases: ['vendor', 'vendor name', 'supplier', 'supplier name'],
      normalize: 'trim'
    },
    narration: {
      type: 'string',
      aliases: ['narration', 'description', 'remarks', 'notes'],
      normalize: 'trim'
    },
    ac_status: {
      type: 'string',
      aliases: ['ac status', 'status', 'condition'],
      normalize: 'lowercase'
    },
    asset_tag_no: {
      type: 'string',
      aliases: ['asset tag', 'tag no', 'tag number', 'asset tag number'],
      normalize: 'trim'
    },
    aging: {
      type: 'string',
      aliases: ['aging', 'age', 'asset age'],
      normalize: 'trim',
      derived: true
    },
    aging_days: {
      type: 'number',
      aliases: ['aging days', 'age in days', 'days old'],
      normalize: 'number',
      derived: true
    },
    custodian: {
      type: 'string',
      aliases: ['custodian', 'owner', 'responsible person', 'in charge'],
      normalize: 'trim'
    },
    under_amc: {
      type: 'boolean',
      aliases: ['under amc', 'amc status', 'in amc'],
      normalize: 'boolean',
      derived: true
    },
    amc_vendor: {
      type: 'string',
      aliases: ['amc vendor', 'amc supplier', 'maintenance vendor'],
      normalize: 'trim'
    },
    vendor_base_locations: {
      type: 'string',
      aliases: ['vendor location', 'vendor base', 'supplier location'],
      normalize: 'trim'
    },
    amc_start_date: {
      type: 'date',
      aliases: ['amc start', 'amc start date', 'amc begins', 'amc from'],
      normalize: 'date'
    },
    amc_rate_per_ton: {
      type: 'number',
      aliases: ['amc rate', 'rate per ton', 'amc cost per ton'],
      normalize: 'number',
      unit: 'currency'
    },
    branch_remarks: {
      type: 'string',
      aliases: ['branch remarks', 'branch notes', 'branch comments'],
      normalize: 'trim'
    },
    central_admin_remarks: {
      type: 'string',
      aliases: ['admin remarks', 'central remarks', 'admin notes', 'central admin remarks'],
      normalize: 'trim'
    },
    volt: {
      type: 'number',
      aliases: ['volt', 'voltage', 'volts', 'v'],
      normalize: 'number',
      unit: 'volts'
    },
    PO_Number: {
      type: 'string',
      aliases: ['po number', 'po no', 'po#', 'purchase order', 'purchase order number'],
      normalize: 'trim',
      pattern: /PO[-\s]?\d+/i
    }
  }
};
