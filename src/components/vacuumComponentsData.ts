export type VacuumComponentId =
  | 'turret-cap'
  | 'lidar-turret'
  | 'control-island'
  | 'top-lid'
  | 'front-tof'
  | 'bumper-shell'
  | 'cyclone-impeller'
  | 'soc-mainboard'
  | 'battery-pack'
  | 'side-wall-sensor'
  | 'cooling-louvers'
  | 'dock-contacts'
  | 'side-brush'
  | 'push-latch'
  | 'mop-module'
  | 'chassis-base';

export interface VacuumComponentSpec {
  id: VacuumComponentId;
  code: string;
  name: string;
  category: string;
  spec: string;
  whatItIs: string;
  functionPerforms: string;
}

export const VACUUM_COMPONENTS: VacuumComponentSpec[] = [
  {
    id: 'turret-cap',
    code: '01',
    name: 'Machined Brushed LiDAR Cap',
    category: 'Navigation Shell',
    spec: '304 Satin Steel · Spring-Loaded',
    whatItIs:
      'A CNC-lathed stainless-steel pressure cap with radial acoustic micro-grooves mounted directly atop the optical turret.',
    functionPerforms:
      'Shields the rotating dToF optics from overhead furniture impact and triggers a 360° omnidirectional pressure switch to reverse out of tight under-cabinet clearances.',
  },
  {
    id: 'lidar-turret',
    code: '02',
    name: '360° Solid-State dToF LiDAR Turret',
    category: 'Spatial Mapping',
    spec: '8 m Range · 2,160 Samples/sec',
    whatItIs:
      'A smoked optical-glass cylindrical drum housing a high-speed rotating Direct Time-of-Flight infrared emitter and avalanche photodiode receiver.',
    functionPerforms:
      'Projects 360° eye-safe laser pulses across every wall and fixture to construct millimeter-accurate 3D room maps and lock localization even in total darkness.',
  },
  {
    id: 'control-island',
    code: '03',
    name: 'Acoustic-Grooved Control Island',
    category: 'Interface & Audio',
    spec: 'Dual Capacitive · Beamforming Mic',
    whatItIs:
      'An elongated beveled aluminum-finish deck machined with longitudinal acoustic channels, capacitive Power/Home controls, and quad microphone ports.',
    functionPerforms:
      'Provides tactile single-touch manual start/docking control and dampens internal plenum turbulence while capturing clean far-field voice commands.',
  },
  {
    id: 'top-lid',
    code: '04',
    name: 'Domed Unibody Top Service Lid',
    category: 'Upper Enclosure',
    spec: 'Acoustic Polycarbonate · Dual Seal',
    whatItIs:
      'A contoured satin-matte structural dome spanning the entire upper deck and seated inside a precision perimeter shadow channel.',
    functionPerforms:
      'Seals the internal airflow chamber to preserve static vacuum pressure, isolates high-frequency impeller resonance down to 42 dB, and hinges upward for dustbin access.',
  },
  {
    id: 'front-tof',
    code: '05',
    name: 'Front 3D Time-of-Flight Depth Visor',
    category: 'Obstacle Avoidance',
    spec: '120° FOV · Structured IR Matrix',
    whatItIs:
      'A curved sapphire-coated optical IR lens flanked by twin vertical structured-light illuminators recessed into the leading bumper nose.',
    functionPerforms:
      'Scans floor clutter in real time to recognize and steer cleanly around cables, slippers, chair legs, and pet bowls before physical contact occurs.',
  },
  {
    id: 'bumper-shell',
    code: '06',
    name: 'Floating Tactile Shock Bumper',
    category: 'Impact Protection',
    spec: '192° Wrap · Dual Hall Sensors',
    whatItIs:
      'A spring-suspended 192° wrap-around front impact shell paired with an elastomer cushion ring and rear shoulder collar.',
    functionPerforms:
      'Absorbs low-speed contact against furniture legs or dark glass panels and trips dual contactless Hall-effect deflection sensors to trigger instant rerouting.',
  },
  {
    id: 'cyclone-impeller',
    code: '07',
    name: '18,000 Pa Brushless Cyclone Impeller',
    category: 'Suction Propulsion',
    spec: '18,000 Pa · 3-Phase BLDC',
    whatItIs:
      'A high-RPM 10-blade radial turbine spun by a compact 3-phase brushless DC motor inside an anodized aluminum volute shroud.',
    functionPerforms:
      'Generates 18,000 Pa peak negative pressure to lift deeply embedded dust, quartz grit, and tangled pet hair from hard-floor seams and dense carpets.',
  },
  {
    id: 'soc-mainboard',
    code: '08',
    name: 'Spatial AI SoC & Thermal Mainboard',
    category: 'Autonomous Compute',
    spec: 'Quad-Core NPU · Copper Heat-Pipe',
    whatItIs:
      'A multi-layer high-density logic PCB featuring an EMI-shielded spatial processor coupled to a direct-contact copper heat dissipation pipe.',
    functionPerforms:
      'Fuses LiDAR point clouds, 3D ToF depth maps, ultrasonic carpet readings, and wheel odometry at millisecond latency to plan parallel zero-overlap cleaning lanes.',
  },
  {
    id: 'battery-pack',
    code: '09',
    name: 'Twin 5,200 mAh High-Density Battery Pack',
    category: 'Energy Storage',
    spec: '5,200 mAh · Balanced Dual-Bank',
    whatItIs:
      'Dual anodized lithium-ion power modules with solid copper busbar terminals distributed symmetrically across the chassis center of mass.',
    functionPerforms:
      'Delivers sustained high-current output for peak 18,000 Pa vacuuming and powers up to 240 minutes of continuous whole-home autonomy per charge.',
  },
  {
    id: 'side-wall-sensor',
    code: '10',
    name: 'Lateral Wall-Follow Optical Sensor',
    category: 'Edge Metrology',
    spec: '2 mm Clearance · Side ToF',
    whatItIs:
      'A side-mounted recessed infrared distance sensor housed behind a flush optical-glass window on the right perimeter skirt.',
    functionPerforms:
      'Continuously measures lateral distance to baseboards, kitchen toe-kicks, and moldings so the robot hugs walls at a tight 2 mm offset without scuffing.',
  },
  {
    id: 'cooling-louvers',
    code: '11',
    name: 'Acoustic Exhaust Cooling Louvers',
    category: 'Thermal & Airflow',
    spec: '14 Precision Fins · Diffused Vent',
    whatItIs:
      'An angled 14-slat acoustic louver array integrated into the right-rear chassis wall directly downstream of the brushless turbine.',
    functionPerforms:
      'Vents filtered motor cooling air upward and outward through staggered baffles to eliminate whistling turbulence and prevent blowing settled floor dust.',
  },
  {
    id: 'dock-contacts',
    code: '12',
    name: 'Rear Charging Contacts & IR Window',
    category: 'Autonomous Docking',
    spec: 'Titanium Electrodes · IR Homing',
    whatItIs:
      'Two beveled brushed-titanium high-current contact plates flanking a central glossy infrared receiver window and auto-empty latch ledge.',
    functionPerforms:
      'Locks onto the Omni Base Station IR beacon for exact reverse docking, establishes fast-charge power delivery, and seals the dust-evacuation duct.',
  },
  {
    id: 'side-brush',
    code: '13',
    name: 'Articulated Extending Side-Brush Arm',
    category: 'Corner Sweeping',
    spec: '3-Arm Rotor · Swing-Out Actuator',
    whatItIs:
      'A motorized three-arm nylon bristle rotor mounted on a swing-out pivot arm tucked under the front-right chassis corner.',
    functionPerforms:
      'Extends outward automatically when approaching 90° room corners or table legs, flicking perimeter debris directly into the central vacuum intake.',
  },
  {
    id: 'push-latch',
    code: '14',
    name: 'PUSH Quick-Release Chassis Latch',
    category: 'Modular Service',
    spec: 'Tool-Free Spring Detent',
    whatItIs:
      'A recessed satin-metallic thumb button ringed in anodized crimson seated flush into the rear-right perimeter skirt.',
    functionPerforms:
      'Unlocks the articulated mop arm carriage in a single press for effortless pad replacement or periodic mechanical inspection without tools.',
  },
  {
    id: 'mop-module',
    code: '15',
    name: '12 mm Auto-Lift Scrubbing Mop Module',
    category: 'Wet Surface Care',
    spec: '12 mm Vertical Lift · Microfiber Pad',
    whatItIs:
      'A cantilevered metallic suspension arm carrying a concentric-weave high-density charcoal microfiber rotary scrubbing pad.',
    functionPerforms:
      'Applies downward rotary scrubbing pressure on tile and hardwood, then elevates 12 mm instantaneously over carpets via ultrasonic floor detection.',
  },
  {
    id: 'chassis-base',
    code: '16',
    name: 'Acoustic Unibody Lower Chassis',
    category: 'Structural Foundation',
    spec: '88 mm Profile · Fiberglass Polymer',
    whatItIs:
      'A rigid glass-fiber reinforced lower monocoque tub integrating wheel-well arches, ultrasonic carpet transducer mounts, and internal air ducts.',
    functionPerforms:
      'Unifies all propulsion, sensing, and scrubbing assemblies into an ultra-low 88 mm silhouette engineered to clear under modern architectural furniture.',
  },
];

export const VACUUM_COMPONENT_MAP: Record<VacuumComponentId, VacuumComponentSpec> =
  Object.fromEntries(VACUUM_COMPONENTS.map((c) => [c.id, c])) as Record<
    VacuumComponentId,
    VacuumComponentSpec
  >;
